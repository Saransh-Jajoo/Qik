import { CLIP_TYPE, CURVE, PUBLIC_KEY_TYPE } from "@/shared/constants";
import type { PublicKeyDoc, RecipientMetadata } from "@/shared/types";
import type { Identity, RecipientUser, Session } from "@/frontend/lib/types";
import { sanitizeName } from "@/frontend/lib/format";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const WRAP_INFO = encoder.encode("filesn4p-live-clipboard-v1");
const CURVE_BITS = 256;

function subtleCrypto() {
  if (!window.crypto?.subtle) {
    throw new Error("Browser encryption requires HTTPS or localhost.");
  }
  return window.crypto.subtle;
}

function randomBytes(length: number) {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return bytes;
}

function toBase64(buffer: ArrayBuffer | Uint8Array) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(String(value || "").replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function exactArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function decodeHeaderJson<T>(value: string | null): T {
  if (!value) throw new Error("Missing encrypted payload metadata.");
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return JSON.parse(decoder.decode(fromBase64(padded))) as T;
}

export async function generateIdentity(): Promise<Identity> {
  const keyPair = await subtleCrypto().generateKey(
    { name: "ECDH", namedCurve: CURVE },
    true,
    ["deriveBits"]
  );
  const spki = await subtleCrypto().exportKey("spki", keyPair.publicKey);
  const hash = new Uint8Array(await subtleCrypto().digest("SHA-256", spki));
  const fingerprint = Array.from(hash.slice(0, 8), (byte) =>
    byte.toString(16).padStart(2, "0").toUpperCase()
  )
    .join("")
    .match(/.{1,4}/g)!
    .join("-");

  return {
    keyPair,
    fingerprint,
    publicKey: {
      type: PUBLIC_KEY_TYPE,
      version: 1,
      algorithm: "ECDH",
      curve: CURVE,
      publicKey: { format: "spki", data: toBase64(spki) }
    }
  };
}

async function importPublicKey(doc: PublicKeyDoc) {
  if (doc.type !== PUBLIC_KEY_TYPE || doc.curve !== CURVE) {
    throw new Error("Recipient key is not supported.");
  }
  return subtleCrypto().importKey(
    "spki",
    fromBase64(doc.publicKey.data),
    { name: "ECDH", namedCurve: CURVE },
    false,
    []
  );
}

async function deriveWrapKey(
  privateKey: CryptoKey,
  publicKey: CryptoKey,
  salt: Uint8Array,
  usages: KeyUsage[]
) {
  const shared = await subtleCrypto().deriveBits(
    { name: "ECDH", public: publicKey },
    privateKey,
    CURVE_BITS
  );
  const material = await subtleCrypto().importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return subtleCrypto().deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: exactArrayBuffer(salt), info: exactArrayBuffer(WRAP_INFO) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    usages
  );
}

export async function encryptForShare(
  files: File[],
  clipboardText: string | undefined,
  recipients: RecipientUser[],
  session: Session,
  identity: Identity
) {
  const fileKey = await subtleCrypto().generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const fileNonce = randomBytes(12);
  const fileInfos = files.map((file) => ({ name: sanitizeName(file.name), sizeBytes: file.size }));
  let encryptedBlob: Blob;

  if (files.length > 0) {
    const manifest = JSON.stringify({ version: 1, files: fileInfos });
    const manifestBytes = encoder.encode(manifest);
    const prefix = new Uint8Array(4);
    new DataView(prefix.buffer).setUint32(0, manifestBytes.length, false);

    const fileBuffers = await Promise.all(files.map((file) => file.arrayBuffer()));
    const totalSize =
      prefix.length +
      manifestBytes.length +
      fileBuffers.reduce((sum, buf) => sum + buf.byteLength, 0);
    const plaintext = new Uint8Array(totalSize);
    let offset = 0;
    plaintext.set(prefix, offset);
    offset += prefix.length;
    plaintext.set(manifestBytes, offset);
    offset += manifestBytes.length;
    for (const buf of fileBuffers) {
      plaintext.set(new Uint8Array(buf), offset);
      offset += buf.byteLength;
    }

    const ciphertext = await subtleCrypto().encrypt(
      { name: "AES-GCM", iv: fileNonce },
      fileKey,
      exactArrayBuffer(plaintext)
    );
    encryptedBlob = new Blob([ciphertext], { type: "application/octet-stream" });
  } else {
    encryptedBlob = new Blob([], { type: "application/octet-stream" });
  }

  const rawFileKey = await subtleCrypto().exportKey("raw", fileKey);

  let clipboardCipherNonce: Uint8Array | undefined;
  let clipboardTextEncrypted: string | undefined;
  if (clipboardText) {
    clipboardCipherNonce = randomBytes(12);
    const clipPlaintext = encoder.encode(clipboardText);
    const clipCiphertext = await subtleCrypto().encrypt(
      { name: "AES-GCM", iv: exactArrayBuffer(clipboardCipherNonce) },
      fileKey,
      exactArrayBuffer(clipPlaintext)
    );
    clipboardTextEncrypted = toBase64(clipCiphertext);
  }

  const recipientMetadata = await Promise.all(
    recipients.map(async (recipient) => {
      const recipientPublicKey = await importPublicKey(recipient.publicKey);
      const ephemeral = await subtleCrypto().generateKey(
        { name: "ECDH", namedCurve: CURVE },
        true,
        ["deriveBits"]
      );
      const wrapSalt = randomBytes(16);
      const wrapNonce = randomBytes(12);
      const wrapKey = await deriveWrapKey(ephemeral.privateKey, recipientPublicKey, wrapSalt, ["encrypt"]);
      const wrappedKey = await subtleCrypto().encrypt(
        { name: "AES-GCM", iv: wrapNonce },
        wrapKey,
        rawFileKey
      );
      const ephemeralPublic = await subtleCrypto().exportKey("spki", ephemeral.publicKey);

      const metadata: RecipientMetadata = {
        type: CLIP_TYPE,
        version: 1,
        algorithm: "ECDH-HKDF-SHA256-AES-256-GCM",
        curve: CURVE,
        filename: fileInfos.length === 1 ? fileInfos[0].name : "shared-files.bin",
        files: fileInfos.length > 1 ? fileInfos : undefined,
        hasClipboard: !!clipboardText,
        sender: { username: session.username, fingerprint: identity.fingerprint },
        recipient: { username: recipient.username, fingerprint: recipient.fingerprint },
        ephemeralPublicKey: { format: "spki", data: toBase64(ephemeralPublic) },
        kdf: { name: "HKDF", hash: "SHA-256", salt: toBase64(wrapSalt), info: toBase64(WRAP_INFO) },
        wrappedKey: { name: "AES-GCM", nonce: toBase64(wrapNonce), data: toBase64(wrappedKey) },
        cipher: { name: "AES-GCM", nonce: toBase64(fileNonce) },
        clipboardCipher: clipboardCipherNonce
          ? { name: "AES-GCM", nonce: toBase64(clipboardCipherNonce) }
          : undefined
      };

      return { id: recipient.id, metadata };
    })
  );

  return {
    encryptedBlob,
    recipients: recipientMetadata,
    clipboardTextEncrypted,
    fileInfos
  };
}

export type DecryptedPayload = {
  files: Array<{ name: string; data: ArrayBuffer }>;
  clipboardText?: string;
};

export async function decryptClip(
  metadata: RecipientMetadata,
  encrypted: ArrayBuffer,
  identity: Identity,
  clipboardEncrypted?: string
): Promise<DecryptedPayload> {
  if (metadata.type !== CLIP_TYPE || metadata.curve !== CURVE) {
    throw new Error("Encrypted payload metadata is invalid.");
  }
  const senderPublic = await subtleCrypto().importKey(
    "spki",
    fromBase64(metadata.ephemeralPublicKey.data),
    { name: "ECDH", namedCurve: CURVE },
    false,
    []
  );
  const wrapKey = await deriveWrapKey(
    identity.keyPair.privateKey,
    senderPublic,
    fromBase64(metadata.kdf.salt),
    ["decrypt"]
  );
  const rawFileKey = await subtleCrypto().decrypt(
    { name: "AES-GCM", iv: fromBase64(metadata.wrappedKey.nonce) },
    wrapKey,
    fromBase64(metadata.wrappedKey.data)
  );
  const fileKey = await subtleCrypto().importKey(
    "raw",
    rawFileKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  if (!encrypted.byteLength) {
    let clipboardText: string | undefined;
    if (metadata.hasClipboard && metadata.clipboardCipher && clipboardEncrypted) {
      const clipCiphertext = fromBase64(clipboardEncrypted);
      const clipPlaintext = await subtleCrypto().decrypt(
        { name: "AES-GCM", iv: fromBase64(metadata.clipboardCipher.nonce) },
        fileKey,
        clipCiphertext
      );
      clipboardText = decoder.decode(clipPlaintext);
    }
    return { files: [], clipboardText };
  }

  const plaintext = await subtleCrypto().decrypt(
    { name: "AES-GCM", iv: fromBase64(metadata.cipher.nonce) },
    fileKey,
    encrypted
  );
  const bytes = new Uint8Array(plaintext);
  const manifestLen = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, false);
  const manifestJson = decoder.decode(bytes.slice(4, 4 + manifestLen));
  const manifest = JSON.parse(manifestJson) as {
    version: number;
    files: Array<{ name: string; sizeBytes: number }>;
  };

  let fileOffset = 4 + manifestLen;
  const files = manifest.files.map((file) => {
    const data = bytes.slice(fileOffset, fileOffset + file.sizeBytes).buffer;
    fileOffset += file.sizeBytes;
    return { name: file.name, data };
  });

  let clipboardText: string | undefined;
  if (metadata.hasClipboard && metadata.clipboardCipher && clipboardEncrypted) {
    const clipCiphertext = fromBase64(clipboardEncrypted);
    const clipPlaintext = await subtleCrypto().decrypt(
      { name: "AES-GCM", iv: fromBase64(metadata.clipboardCipher.nonce) },
      fileKey,
      clipCiphertext
    );
    clipboardText = decoder.decode(clipPlaintext);
  }

  return { files, clipboardText };
}
