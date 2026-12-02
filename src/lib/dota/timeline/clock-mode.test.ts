import { describe, expect, it } from "vitest";
import { hoverMode } from "./clock-mode";

describe("hoverMode: o que o mouse em cima da linha do tempo faz", () => {
  it("solto, o mapa e o cartão seguem o mouse", () => {
    expect(hoverMode(false, false)).toBe("previa");
  });

  it("travado pelo clique, o mouse só mostra a linha-fantasma e o instante fica parado", () => {
    expect(hoverMode(false, true)).toBe("fantasma");
  });

  it("tocando, o mouse não mexe em nada", () => {
    expect(hoverMode(true, false)).toBe("nada");
    expect(hoverMode(true, true)).toBe("nada");
  });
});
