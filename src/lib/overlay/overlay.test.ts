import { describe, expect, it } from "vitest";
import { OVERLAY_BUCKET, OVERLAY_FILENAME, OVERLAY_REQUIREMENTS, OVERLAY_SHA256, OVERLAY_SIZE_BYTES, OVERLAY_STORAGE_PATH, OVERLAY_VERSION, overlaySizeLabel } from "./constants";
import { estadoOverlay, podeBaixarOverlay } from "./acesso";

describe("overlay: constantes do download", () => {
  it("o zip é o build validado em 06/12/2026", () => {
    expect(OVERLAY_VERSION).toBe("0.2.3");
    expect(OVERLAY_FILENAME).toBe("FORMULADOTA-Overlay-Setup-0.2.3.exe");
    expect(OVERLAY_SIZE_BYTES).toBe(91_161_361);
    expect(OVERLAY_SHA256).toBe("a9f9f71e871e871422043b2f2df963195439a23ca1f682f7dd5d834cfa6f6194");
    expect(OVERLAY_BUCKET).toBe("overlay-downloads");
    expect(OVERLAY_STORAGE_PATH).toBe("updates/win-x64/0.2.3/qN3ldz7uE0p-aWqumxB4Oou-iQCbOhPNqUSn5Tg9WixLUbYZCkIOA6Mj5XxJpqriyzKHfDlyMpmCqGMRvoa30Q/FORMULADOTA-Overlay-Setup-0.2.3.exe");
    expect(overlaySizeLabel()).toBe("87 MB");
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
