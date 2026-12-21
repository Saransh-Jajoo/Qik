import { jsonOk } from "@/backend/http";
import { isDurableStoreConfigured } from "@/backend/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return jsonOk({
    status: "ok",
    durableStore: isDurableStoreConfigured(),
    blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN)
  });
}
