import { jsonError, jsonOk } from "@/backend/http";
import { enforceRateLimit, listUsers } from "@/backend/store";
import { cleanRoomId } from "@/backend/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ roomId: string }> }) {
  try {
    await enforceRateLimit(request, "users", 120, 60);
    const { roomId: rawRoomId } = await context.params;
    const url = new URL(request.url);
    const roomId = cleanRoomId(rawRoomId);
    const currentUserId = url.searchParams.get("userId") || "";
    const users = await listUsers(roomId, currentUserId);

    return jsonOk({
      users: users.map((user) => {
        const isSelf = user.id === currentUserId;
        return {
          id: user.id,
          username: user.username,
          publicKey: user.publicKey,
          fingerprint: user.fingerprint,
          ...(isSelf ? { joinedAt: user.joinedAt, lastSeen: user.lastSeen } : {}),
          isSelf
        };
      })
    });
  } catch (error) {
    return jsonError(error);
  }
}
