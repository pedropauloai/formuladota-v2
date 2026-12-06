import { describe, expect, it } from "vitest";
import { OVERLAY_BUCKET, OVERLAY_FILENAME, OVERLAY_REQUIREMENTS, OVERLAY_SHA256, OVERLAY_SIZE_BYTES, OVERLAY_STORAGE_PATH, OVERLAY_VERSION, overlaySizeLabel } from "./constants";
import { estadoOverlay, podeBaixarOverlay } from "./acesso";

describe("overlay: constantes do download", () => {
  it("o zip é o build validado em 06/12/2026", () => {
    expect(OVERLAY_VERSION).toBe("0.1.0");
    expect(OVERLAY_FILENAME).toBe("DOTA-EDGE-Overlay-win64.zip");
    expect(OVERLAY_SIZE_BYTES).toBe(119_125_288);
    expect(OVERLAY_SHA256).toBe("292cce2cabd0a9143206fe3b9793e3ea572c78fe1d07f6e44c5e3a71b1cee9d9");
    expect(OVERLAY_BUCKET).toBe("overlay-downloads");
    expect(OVERLAY_STORAGE_PATH).toBe("DOTA-EDGE-Overlay-win64.zip");
    expect(overlaySizeLabel()).toBe("114 MB");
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
