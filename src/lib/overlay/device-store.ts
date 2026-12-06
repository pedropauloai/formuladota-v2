import { NextResponse } from "next/server";
import { allowRequest, clientIp } from "@/lib/loja/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";
import { EXPIRES_IN, POLL_INTERVAL, VERIFICATION_URL, hashCode, newToken, newUserCode } from "./device-license";

export function licenseJson(body: object, status = 200, retryAfter?: number) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter) headers["Retry-After"] = String(retryAfter);
  return NextResponse.json(body, { status, headers });
}

export function licenseLimit(request: Request, scope: string, perMinute: number) {
  return allowRequest("overlay-license-" + scope, clientIp(request.headers), perMinute, 60_000);
}

export async function startPairing() {
  const db = createServiceClient();
  const deviceCode = newToken(), raw = newUserCode(), now = Date.now();
  // Opportunistic cleanup at most once in 16 starts; always respect expiry in RPCs.
  if (raw.startsWith("P") || raw.startsWith("Q")) {
    await db.from("overlay_device_codes").delete().lt("expires_at", new Date(now).toISOString());
  }
  const { error } = await db.from("overlay_device_codes").insert({
    device_hash: hashCode("device", deviceCode), code_hash: hashCode("user", raw),
    expires_at: new Date(now + EXPIRES_IN * 1000).toISOString(),
  });
  if (error) throw new Error("overlay device pairing unavailable");
  return {
    deviceCode, userCode: raw.slice(0, 5) + "-" + raw.slice(5), verificationUrl: VERIFICATION_URL,
    expiresIn: EXPIRES_IN, pollInterval: POLL_INTERVAL,
  };
}

export async function redeemPairing(deviceCode: string) {
  const token = newToken();
  const { data, error } = await createServiceClient().rpc("overlay_device_redeem", {
    p_device_hash: hashCode("device", deviceCode), p_token_hash: hashCode("bearer", token),
  });
  if (error) throw new Error("overlay device redemption unavailable");
  if (data === "pending" || data === "expired") return { status: data };
  if (data === "approved") return { status: data, token };
  throw new Error("unknown overlay redemption result");
}

export async function approvePairing(code: string, userId: string) {
  const { data, error } = await createServiceClient().rpc("overlay_device_approve", {
    p_code_hash: hashCode("user", code), p_user_id: userId,
  });
  if (error) throw new Error("overlay device approval unavailable");
  return data === true;
}

export async function findSession(token: string) {
  const { data, error } = await createServiceClient().from("overlay_device_sessions")
    .select("user_id").eq("token_hash", hashCode("bearer", token))
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw new Error("overlay device sessions unavailable");
  return data?.user_id ?? null;
}

export async function readSmallBody(request: Request): Promise<string | null> {
  if (!request.body) return null;
  const reader = request.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, text = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) return text + decoder.decode();
      bytes += part.value.byteLength;
      if (bytes > 512) { await reader.cancel(); return null; }
      text += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
