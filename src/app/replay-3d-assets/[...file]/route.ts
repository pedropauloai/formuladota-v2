import { canReadReplay3DAssets } from "@/lib/dota/replay-3d/access";
import { replayAssetType, REPLAY_3D_BUCKET } from "@/lib/dota/replay-3d/asset-policy";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "private, no-store", "Vary": "Cookie", "X-Content-Type-Options": "nosniff" };
function unavailable() {
  return new Response(null, { status: 404, headers: NO_CACHE });
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string[] }> }) {
  const { file } = await params;
  const type = replayAssetType(file);
  if (type === null || !(await canReadReplay3DAssets())) return unavailable();
  try {
    const { data, error } = await createServiceClient().storage.from(REPLAY_3D_BUCKET).download(file.join("/"));
    if (error || !data || data.size > 16 * 1024 * 1024) return unavailable();
    return new Response(data, { headers: { ...NO_CACHE, "Content-Type": type } });
  } catch {
    return unavailable();
  }
}
