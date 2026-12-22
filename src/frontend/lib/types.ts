import type { ContentType, ExpiryMode } from "@/shared/constants";
import type { FileInfo, PublicKeyDoc } from "@/shared/types";

export type Theme = "light" | "dark";
export type AppView = "home" | "inbox" | "compose" | "sent" | "security";
export type EntryView = "landing" | "lobby";
export type PolicyPreset = "time" | "downloads" | "single_open" | "single_copy";

export type Identity = {
  keyPair: CryptoKeyPair;
  publicKey: PublicKeyDoc;
  fingerprint: string;
};

export type RecipientUser = {
  id: string;
  username: string;
  publicKey: PublicKeyDoc;
  fingerprint: string;
  isSelf?: boolean;
};

export type Session = {
  roomId: string;
  userId: string;
  username: string;
  durableStore: boolean;
  blobConfigured: boolean;
};

export type TransferStage =
  | "idle"
  | "preparing"
  | "encrypting"
  | "uploading"
  | "sending"
  | "completed"
  | "failed";

export type SentTransfer = {
  shareId: string;
  recipients: Array<{ id: string; username: string; fingerprint: string }>;
  contentType: ContentType;
  originalName: string;
  files: FileInfo[];
  hasClipboard: boolean;
  sizeBytes: number;
  createdAt: number;
  expiresAt: number;
  expiryMode: ExpiryMode;
  policyPreset: PolicyPreset;
  downloadLimit: number;
};

export type ToastMessage = {
  id: string;
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
};
