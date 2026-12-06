import { NextResponse } from "next/server";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { ACTIVATION_PATH, isActivationOrigin, readUserCode } from "@/lib/overlay/device-license";
import { approvePairing, licenseJson, licenseLimit, readSmallBody } from "@/lib/overlay/device-store";
import { getCurrentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function finish(request: Request, status: string) {
  const response = NextResponse.redirect(new URL(ACTIVATION_PATH + "?estado=" + status, request.url), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  if (!isActivationOrigin(request.headers.get("origin"), request.url)) {
    return licenseJson({ error: "origem_invalida" }, 403);
  }
  if (!licenseLimit(request, "approve", 30)) return finish(request, "limite");
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent(ACTIVATION_PATH), request.url), 303);
  if (!allowRequest("overlay-license-user", user.id, 8, 60_000)) return finish(request, "limite");
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return finish(request, "codigo");
  const raw = await readSmallBody(request);
  const form = raw ? new URLSearchParams(raw) : null;
  const code = readUserCode(form?.get("codigo"));
  if (!code || form?.get("confirmar") !== "sim") return finish(request, "codigo");
  try {
    if (!(await hasActiveBattlepass(user.id))) return finish(request, "assinatura");
    return finish(request, (await approvePairing(code, user.id)) ? "pronto" : "codigo");
  } catch {
    return finish(request, "erro");
  }
}
