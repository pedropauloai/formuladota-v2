import { describe, expect, it } from "vitest";
import { bottomCta } from "./bottom-cta";

describe("botão principal da barra inferior", () => {
  it.each([true, false])("mantém Buscar Partida com Loja=%s, fila pausada ou ativa", (showLoja) => {
    for (const queuePaused of [true, false]) {
      expect(bottomCta({ inQueue: false, queuePaused, showLoja })).toBe("buscar_partida");
    }
  });

  it("preserva o espaço da ação de compra na Loja durante a pausa", () => {
    expect(bottomCta({ inQueue: false, queuePaused: true, showLoja: true, hidePartyCta: true })).toBe("sem_cta");
    expect(bottomCta({ inQueue: false, queuePaused: false, showLoja: true, hidePartyCta: true })).toBe("buscar_partida");
  });

  it("quem está numa fila vê a própria fila primeiro", () => {
    expect(bottomCta({ inQueue: true, queuePaused: true, showLoja: true, hidePartyCta: true })).toBe("na_fila");
  });
});
