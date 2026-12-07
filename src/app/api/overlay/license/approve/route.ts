import { NextResponse } from "next/server";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { ACTIVATION_LANDING_PATH, getActivationOrigin, isActivationOrigin, readUserCode } from "@/lib/overlay/device-license";
import { approvePairing, licenseJson, licenseLimit, readSmallBody } from "@/lib/overlay/device-store";
import { getCurrentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function redirect(path: string, trustedOrigin: string) {
  const response = NextResponse.redirect(new URL(path, trustedOrigin), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function finish(trustedOrigin: string, status: string) {
  const url = new URL(ACTIVATION_LANDING_PATH, trustedOrigin);
  url.searchParams.set("estado", status);
  return redirect(url.href, trustedOrigin);
}

export async function POST(request: Request) {
  const allowLocal = process.env.NODE_ENV !== "production";
  if (!isActivationOrigin(request.headers.get("origin"), request.url, request.headers.get("sec-fetch-site"), allowLocal)) {
    return licenseJson({ error: "origem_invalida" }, 403);
  }
  const trustedOrigin = getActivationOrigin(request.url, allowLocal);
  if (!licenseLimit(request, "approve", 30)) return finish(trustedOrigin, "limite");
  const user = await getCurrentUser();
  if (!user) return redirect("/login?next=" + encodeURIComponent(ACTIVATION_LANDING_PATH), trustedOrigin);
  if (!allowRequest("overlay-license-user", user.id, 8, 60_000)) return finish(trustedOrigin, "limite");
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return finish(trustedOrigin, "codigo");
  const raw = await readSmallBody(request);
  const form = raw ? new URLSearchParams(raw) : null;
  const code = readUserCode(form?.get("codigo"));
  if (!code || form?.get("confirmar") !== "sim") return finish(trustedOrigin, "codigo");
  try {
    if (!(await hasActiveBattlepass(user.id))) return finish(trustedOrigin, "assinatura");
    return finish(trustedOrigin, (await approvePairing(code, user.id)) ? "pronto" : "codigo");
  } catch {
    return finish(trustedOrigin, "erro");
  }
}
