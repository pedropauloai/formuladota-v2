import { describe, expect, it } from "vitest";
import { computePos, floatingRoot } from "./floating-position";

const TELA = { w: 1920, h: 1080 };
const icone = (left: number, top: number, w = 28, h = 20) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h });

describe("onde a caixinha da dica abre", () => {
  it("abre em cima do ícone, centrada, quando cabe", () => {
    expect(computePos(icone(500, 500), 340, 200, "top", "center", 8, TELA)).toEqual({ x: 344, y: 292, side: "top" });
  });

  it("vira para baixo quando não cabe em cima", () => {
    const pos = computePos(icone(500, 40), 340, 200, "top", "center", 8, TELA);
    expect(pos.side).toBe("bottom");
    expect(pos.y).toBe(68);
  });

  it("nunca sai pela direita nem pela esquerda da tela", () => {
    expect(computePos(icone(1900, 500), 340, 200, "top", "center", 8, TELA).x).toBe(1920 - 8 - 340);
    expect(computePos(icone(2, 500), 340, 200, "top", "center", 8, TELA).x).toBe(8);
  });

  it("prende na tela a caixinha mais alta que o espaço dos dois lados", () => {
    const pos = computePos(icone(500, 500), 340, 1200, "top", "center", 8, TELA);
    expect(pos.y).toBeGreaterThanOrEqual(8);
  });

  it("vira para a esquerda quando o lado direito pedido não cabe", () => {
    const pos = computePos(icone(1800, 500), 340, 200, "right", "center", 8, TELA);
    expect(pos.side).toBe("left");
    expect(pos.x).toBe(1800 - 8 - 340);
  });
});

describe("onde a caixinha mora na página", () => {
  const body = { nome: "body" } as unknown as HTMLElement;

  it("mora no body fora da tela cheia", () => {
    expect(floatingRoot({ fullscreenElement: null, body })).toBe(body);
  });

  it("mora dentro do elemento em tela cheia, que é o único que o navegador desenha", () => {
    const mapa = { nome: "mapa" } as unknown as Element;
    expect(floatingRoot({ fullscreenElement: mapa, body })).toBe(mapa);
  });
});
