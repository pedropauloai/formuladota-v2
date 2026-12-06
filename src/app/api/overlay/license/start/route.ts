import { licenseJson, licenseLimit, startPairing } from "@/lib/overlay/device-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!licenseLimit(request, "start", 10)) return licenseJson({ error: "muitas" }, 429, 60);
  try {
    return licenseJson(await startPairing());
  } catch {
    return licenseJson({ error: "indisponivel" }, 503);
  }
}
