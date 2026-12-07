import { describe, expect, it } from "vitest";
import { DAY_MS } from "@/lib/battlepass/config";
import { overlayAccessDays, overlayActivationResult } from "./activation-view";

describe("ativação na página do Overlay", () => {
  it("só aceita estados conhecidos nos URLs antigos e novos", () => {
    expect(overlayActivationResult("pronto")).toBe("pronto");
    expect(overlayActivationResult("codigo")).toBe("codigo");
    expect(overlayActivationResult(["pronto"])).toBeNull();
    expect(overlayActivationResult("toString")).toBeNull();
  });
  it("só conta dias para um prazo válido e futuro", () => {
    const now = Date.UTC(2026, 11, 7);
    expect(overlayAccessDays(now + DAY_MS * 3, now)).toBe(3);
    expect(overlayAccessDays(now + 1, now)).toBe(1);
    expect(overlayAccessDays(now, now)).toBeNull();
    expect(overlayAccessDays(now - DAY_MS, now)).toBeNull();
    expect(overlayAccessDays(null, now)).toBeNull();
  });
});
