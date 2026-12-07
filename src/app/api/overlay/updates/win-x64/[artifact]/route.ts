import { getCloudflareContext } from "@opennextjs/cloudflare";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { hashCode, readBearer } from "@/lib/overlay/device-license";
import { findSession, licenseLimit } from "@/lib/overlay/device-store";
import { parseApprovedRelease, readByteRange, releaseManifest } from "@/lib/overlay/windows-updates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Vary": "Authorization",
  "X-Content-Type-Options": "nosniff",
};

function empty(status: number, headers: HeadersInit = {}) {
  return new Response(null, { status, headers: { ...privateHeaders, ...headers } });
}

async function serve(request: Request, artifact: string, headOnly: boolean) {
  if (!licenseLimit(request, "updates", 120)) return empty(429, { "Retry-After": "60" });
  const token = readBearer(request.headers.get("authorization"));
  if (!token) return empty(401);
  if (!allowRequest("overlay-update-token", hashCode("bearer", token), 24, 60_000)) {
    return empty(429, { "Retry-After": "60" });
  }

  try {
    const userId = await findSession(token);
    if (!userId) return empty(401);
    if (!(await hasActiveBattlepass(userId))) return empty(403);

    const env = getCloudflareContext().env;
    const release = parseApprovedRelease(env.OVERLAY_WINDOWS_UPDATE_RELEASE);
    if (!release) return empty(404);
    const isManifest = artifact === "latest.yml";
    const isInstaller = artifact === release.filename;
    const isBlockmap = artifact === release.filename + ".blockmap";
    if (!isManifest && !isInstaller && !isBlockmap) return empty(404);
    const bucket = env.OVERLAY_R2;
    if (!bucket) return empty(503);

    const key = release.prefix + (isManifest ? release.filename : artifact);
    const metadata = await bucket.head(key);
    if (!metadata || metadata.size <= 0) return empty(isBlockmap ? 404 : 503);
    if (isManifest) {
      const body = releaseManifest(release, metadata.size);
      return new Response(headOnly ? null : body, { headers: {
        ...privateHeaders,
        "Content-Type": "application/yaml; charset=utf-8",
        "Content-Length": String(body.length),
      } });
    }

    const size = metadata.size;
    const range = readByteRange(request.headers.get("range"), size);
    if (range === false) return empty(416, { "Content-Range": `bytes */${size}` });
    const headers: Record<string, string> = {
      ...privateHeaders,
      "Accept-Ranges": "bytes",
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${artifact}"`,
      "Content-Length": String(range ? range.length : size),
    };
    if (range) headers["Content-Range"] = `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`;
    if (headOnly) return new Response(null, { status: range ? 206 : 200, headers });
    const object = await bucket.get(key, {
      onlyIf: { etagMatches: metadata.etag },
      ...(range ? { range } : {}),
    });
    if (!object || !("body" in object)) return empty(503);
    return new Response(object.body, { status: range ? 206 : 200, headers });
  } catch {
    return empty(503);
  }
}

type Context = { params: Promise<{ artifact: string }> };

export async function GET(request: Request, { params }: Context) {
  return serve(request, (await params).artifact, false);
}

export async function HEAD(request: Request, { params }: Context) {
  return serve(request, (await params).artifact, true);
}