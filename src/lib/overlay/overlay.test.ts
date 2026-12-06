import { describe, expect, it } from "vitest";
import { OVERLAY_BUCKET, OVERLAY_FILENAME, OVERLAY_REQUIREMENTS, OVERLAY_SHA256, OVERLAY_SIZE_BYTES, OVERLAY_STORAGE_PATH, OVERLAY_VERSION, overlaySizeLabel } from "./constants";
import { estadoOverlay, podeBaixarOverlay } from "./acesso";

describe("overlay: constantes do download", () => {
  it("o zip é o build validado em 06/12/2026", () => {
    expect(OVERLAY_VERSION).toBe("0.2.0");
    expect(OVERLAY_FILENAME).toBe("FORMULADOTA-Overlay-win64.zip");
    expect(OVERLAY_SIZE_BYTES).toBe(123_089_538);
    expect(OVERLAY_SHA256).toBe("1e44b163f41b94c034b4abeb5e5993ba5092e78cf02a52336a407f3d636bee3e");
    expect(OVERLAY_BUCKET).toBe("overlay-downloads");
    expect(OVERLAY_STORAGE_PATH).toBe("releases/1e44b163f41b/FORMULADOTA-Overlay-win64.zip");
    expect(overlaySizeLabel()).toBe("117 MB");
    expect(OVERLAY_REQUIREMENTS).toContain("Battle Pass ativo");
  });
});

describe("overlay: quem baixa", () => {
  it("visitante entra, logado sem assinar vai aos planos, assinante baixa", () => {
    expect(estadoOverlay({ logado: false, assinante: false })).toBe("visitante");
    expect(estadoOverlay({ logado: true, assinante: false })).toBe("semAssinatura");
    expect(estadoOverlay({ logado: true, assinante: true })).toBe("assinante");
    expect(podeBaixarOverlay("visitante")).toBe(false);
    expect(podeBaixarOverlay("semAssinatura")).toBe(false);
    expect(podeBaixarOverlay("assinante")).toBe(true);
  });
});
