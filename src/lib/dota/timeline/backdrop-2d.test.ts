import { describe, expect, it } from "vitest";
import { cellToOldgrowthPct, cellToWorld, OLDGROWTH_742, worldToPct } from "./backdrop-2d";

describe("cellToWorld", () => {
  it("bate exato com o static do .detl da partida 9117037027 (torres T1–T3)", () => {
    // Células: src/lib/dota/timeline/map.ts (SEEDS). Mundo: static do .detl,
    // decodificado com o decoder vendorizado (/tmp/detl-harness/dump-static.mts).
    const casos: [string, { x: number; y: number }, { x: number; y: number }][] = [
      ["radiant tower1_top", { x: 78, y: 142 }, { x: -6400, y: 1792 }],
      ["radiant tower2_top", { x: 76, y: 120 }, { x: -6656, y: -1024 }],
      ["radiant tower3_top", { x: 76, y: 100 }, { x: -6656, y: -3584 }],
      ["radiant tower1_mid", { x: 118, y: 118 }, { x: -1280, y: -1280 }],
      ["radiant tower2_mid", { x: 104, y: 106 }, { x: -3072, y: -2816 }],
      ["radiant tower3_mid", { x: 90, y: 94 }, { x: -4864, y: -4352 }],
      ["radiant tower1_bot", { x: 164, y: 78 }, { x: 4608, y: -6400 }],
      ["radiant tower2_bot", { x: 124, y: 78 }, { x: -512, y: -6400 }],
      ["radiant tower3_bot", { x: 96, y: 80 }, { x: -4096, y: -6144 }],
      ["dire tower1_top", { x: 86, y: 174 }, { x: -5376, y: 5888 }],
      ["dire tower2_top", { x: 126, y: 174 }, { x: -256, y: 5888 }],
      ["dire tower3_top", { x: 154, y: 172 }, { x: 3328, y: 5632 }],
      ["dire tower1_mid", { x: 134, y: 134 }, { x: 768, y: 768 }],
      ["dire tower2_mid", { x: 148, y: 144 }, { x: 2560, y: 2048 }],
      ["dire tower3_mid", { x: 160, y: 156 }, { x: 4096, y: 3584 }],
      ["dire tower1_bot", { x: 176, y: 110 }, { x: 6144, y: -2304 }],
      ["dire tower2_bot", { x: 178, y: 130 }, { x: 6400, y: 256 }],
      ["dire tower3_bot", { x: 176, y: 150 }, { x: 6144, y: 2816 }],
    ];
    for (const [nome, celula, mundo] of casos) {
      expect(cellToWorld(celula), nome).toEqual(mundo);
    }
  });

  it("bate exato nas duas T4 e nas duas tocas do Roshan", () => {
    expect(cellToWorld({ x: 82, y: 90 })).toEqual({ x: -5888, y: -4864 });
    expect(cellToWorld({ x: 84, y: 86 })).toEqual({ x: -5632, y: -5376 });
    expect(cellToWorld({ x: 102, y: 146 })).toEqual({ x: -3328, y: 2304 });
    expect(cellToWorld({ x: 150, y: 106 })).toEqual({ x: 2816, y: -2816 });
  });
});

describe("worldToPct (Oldgrowth 7.42)", () => {
  it("a torre1_top Radiant cai no mesmo lugar da arte que no minimapa do jogo (a menos do enquadramento)", () => {
    // Mundo (-6400,1792) → 17,97% / 39,89% na arte Oldgrowth. Na arte do jogo
    // (células 56–200) a mesma torre está em 15,28% / 40,28%: perto no Y e
    // deslocada no X porque as artes têm enquadramentos diferentes — por isso
    // os marcadores TÊM que usar a conta do mundo, e não a de células.
    const p = worldToPct({ x: -6400, y: 1792 });
    expect(p.x).toBeCloseTo(17.97, 2);
    expect(p.y).toBeCloseTo(39.89, 2);
  });

  it("cellToOldgrowthPct é a composição das duas contas", () => {
    expect(cellToOldgrowthPct({ x: 78, y: 142 })).toEqual(worldToPct({ x: -6400, y: 1792 }));
  });

  it("o retângulo calibrado é o do D2Edge (web/src/lib/maps.ts)", () => {
    expect(OLDGROWTH_742.x0).toBe(-9990);
    expect(OLDGROWTH_742.w).toBeCloseTo(4096 * 4.878, 6);
    expect(OLDGROWTH_742.h).toBeCloseTo(4096 * 5.1015, 6);
  });
});
