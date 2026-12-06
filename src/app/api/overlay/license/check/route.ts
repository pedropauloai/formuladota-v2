import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { classifySubscription, hashCode, readBearer } from "@/lib/overlay/device-license";
import { findSession, licenseJson, licenseLimit } from "@/lib/overlay/device-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!licenseLimit(request, "check", 120)) return licenseJson({ error: "muitas" }, 429, 60);
  const token = readBearer(request.headers.get("authorization"));
  if (!token) return licenseJson({ active: false }, 401);
  if (!allowRequest("overlay-check-token", hashCode("bearer", token), 12, 60_000)) {
    return licenseJson({ error: "muitas" }, 429, 60);
  }
  try {
    const userId = await findSession(token);
    if (!userId) return licenseJson({ active: false }, 401);
    const { status, active } = classifySubscription(await hasActiveBattlepass(userId));
    return licenseJson({ active }, status);
  } catch {
    return licenseJson({ error: "indisponivel" }, 503);
  }
}
