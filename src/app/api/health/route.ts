import { jsonOk } from "@/backend/http";
import { isBlobConfigured } from "@/backend/env";
import { isDurableStoreConfigured } from "@/backend/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return jsonOk({
    status: "ok",
    durableStore: isDurableStoreConfigured(),
    blobConfigured: isBlobConfigured()
  });
}
