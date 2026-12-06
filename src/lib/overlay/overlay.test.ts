import { describe, expect, it } from "vitest";
import { OVERLAY_BUCKET, OVERLAY_FILENAME, OVERLAY_REQUIREMENTS, OVERLAY_SHA256, OVERLAY_SIZE_BYTES, OVERLAY_STORAGE_PATH, OVERLAY_VERSION, overlaySizeLabel } from "./constants";
import { estadoOverlay, podeBaixarOverlay } from "./acesso";

describe("overlay: constantes do download", () => {
  it("o zip é o build validado em 06/12/2026", () => {
    expect(OVERLAY_VERSION).toBe("0.2.1");
    expect(OVERLAY_FILENAME).toBe("FORMULADOTA-Overlay-win64.zip");
    expect(OVERLAY_SIZE_BYTES).toBe(123_088_826);
    expect(OVERLAY_SHA256).toBe("6730ed5b62e407c597b9ec12f54c976a8c13178a9e34cb31988b01398afc794c");
    expect(OVERLAY_BUCKET).toBe("overlay-downloads");
    expect(OVERLAY_STORAGE_PATH).toBe("releases/6730ed5b62e4/FORMULADOTA-Overlay-win64.zip");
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
