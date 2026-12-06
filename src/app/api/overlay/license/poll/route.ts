import { allowRequest } from "@/lib/loja/rate-limit";
import { hashCode, readToken } from "@/lib/overlay/device-license";
import { licenseJson, licenseLimit, readSmallBody, redeemPairing } from "@/lib/overlay/device-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!licenseLimit(request, "poll", 120)) return licenseJson({ error: "muitas" }, 429, 15);
  const text = await readSmallBody(request);
  let device: string | null;
  try {
    device = text ? readToken(JSON.parse(text)?.deviceCode) : null;
  } catch {
    device = null;
  }
  if (!device) return licenseJson({ status: "expired" });
  if (!allowRequest("overlay-poll-code", hashCode("device", device), 15, 60_000)) {
    return licenseJson({ error: "muitas" }, 429, 15);
  }
  try {
    return licenseJson(await redeemPairing(device));
  } catch {
    return licenseJson({ error: "indisponivel" }, 503);
  }
}
