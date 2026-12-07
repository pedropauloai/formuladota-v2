import { DAY_MS } from "@/lib/battlepass/config";

export const OVERLAY_ACTIVATION_ANCHOR = "/overlay#ativar";
const RESULT_CODES = ["pronto", "codigo", "assinatura", "limite", "erro"] as const;
export type OverlayActivationResult = (typeof RESULT_CODES)[number];

export function overlayActivationResult(value: unknown): OverlayActivationResult | null {
  return typeof value === "string" ? RESULT_CODES.find((code) => code === value) ?? null : null;
}

export function overlayAccessDays(end: number | null, now: number): number | null {
  if (end === null || !Number.isFinite(end) || !Number.isFinite(now) || end <= now) return null;
  return Math.ceil((end - now) / DAY_MS);
}
