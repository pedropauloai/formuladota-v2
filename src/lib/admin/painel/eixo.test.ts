import { describe, expect, it } from "vitest";
import { eixo } from "./eixo";

describe("eixo", () => {
  it("R$ 25 no maior dia vira 0, 10, 20 e 30", () => {
    expect(eixo(25)).toEqual({ topo: 30, marcas: [0, 10, 20, 30] });
  });

  it("45 visitas no maior dia vira 0, 20, 40 e 60", () => {
    expect(eixo(45)).toEqual({ topo: 60, marcas: [0, 20, 40, 60] });
  });

  it("valor que já é redondo fica no topo", () => {
    expect(eixo(150)).toEqual({ topo: 150, marcas: [0, 50, 100, 150] });
  });

  it("contagem pequena não ganha meio no eixo", () => {
    expect(eixo(1)).toEqual({ topo: 1, marcas: [0, 1] });
    expect(eixo(2)).toEqual({ topo: 2, marcas: [0, 1, 2] });
  });

  it("período sem nada marca só o zero", () => {
    expect(eixo(0)).toEqual({ topo: 1, marcas: [0] });
  });
});
