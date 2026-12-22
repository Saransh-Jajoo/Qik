import { jsonError, jsonOk, readJson } from "@/backend/http";
import { isBlobConfigured } from "@/backend/env";
import { createUser, enforceRateLimit, isDurableStoreConfigured } from "@/backend/store";
import { validateFingerprint, validatePublicKey, validateUsername } from "@/backend/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, "join", 12, 60);
    const payload = await readJson(request);
    const user = await createUser({
      username: validateUsername(payload.username),
      publicKey: validatePublicKey(payload.publicKey),
      fingerprint: validateFingerprint(payload.fingerprint)
    });

    return jsonOk({
      roomId: user.roomId,
      userId: user.id,
      username: user.username,
      durableStore: isDurableStoreConfigured(),
      blobConfigured: isBlobConfigured()
    });
  } catch (error) {
    return jsonError(error);
  }
}
