import { describe, expect, it } from "vitest";
import { heroAt, isDeadAt, levelAt, trailOf } from "./positions";
import { REPLAY_VIEW_VERSION } from "./replay";
import { detlToReplayView, type DetlFrames } from "./replay-detl";

// Dois heróis do .detl (quadros de ~1 s, o primeiro no pré-jogo): o 0 morre
// aos 10 s e volta aos 20 s, sobe para o nível 2 aos 11 s; o 1 não morre.
// Posições em unidades do mundo (a fonte Radiant fica perto de (-6400, -6400)).
const FRAMES: DetlFrames = {
  t: [-90, -89, 0, 1, 2, 10, 11, 20],
  heroes: [
    {
      x: [-6400, -6300, -6200, -5000, -4000, -3000, -2000, -6200],
      y: [-6400, -6300, -6200, -5000, -4000, -3000, -2000, -6200],
      alive: [1, 1, 1, 1, 1, 0, 0, 1],
      level: [1, 1, 1, 1, 1, 1, 2, 2],
    },
    {
      x: [6400, 6300, 6200, 5000, 4000, 3000, 2000, 1000],
      y: [6400, 6300, 6200, 5000, 4000, 3000, 2000, 1000],
      alive: [1, 1, 1, 1, 1, 1, 1, 1],
      level: [1, 1, 1, 1, 1, 1, 1, 2],
    },
  ],
};

describe("detlToReplayView: o .detl do 3D como reprodução do mapa 2D", () => {
  const view = detlToReplayView(FRAMES, [34, 131]);

  it("a versão e os heróis na ordem dos slots, sem chance de vitória", () => {
    expect(view.version).toBe(REPLAY_VIEW_VERSION);
    expect(view.players.map((p) => [p.slot, p.heroId])).toEqual([[0, 34], [1, 131]]);
    expect(view.winRates).toBeNull();
  });

  it("as posições em células desde o primeiro quadro do pré-jogo, sem os segundos de morto", () => {
    const h0 = view.players[0];
    // O mundo (-6400, -6400) vira a célula (78, 78); o morto some.
    expect(h0?.t).toEqual([-90, -89, 0, 1, 2, 20]);
    expect(h0?.x[0]).toBeCloseTo(78, 4);
    expect(h0?.y[0]).toBeCloseTo(78, 4);
    expect(view.players[1]?.t).toEqual([-90, -89, 0, 1, 2, 10, 11, 20]);
  });

  it("no pré-jogo o herói fica no último registro (sem deslize pelo vão até o 0:00)", () => {
    const h0 = view.players[0];
    // Entre -89 e 0 não há registro: o herói fica onde estava (-6300 → célula 78,78), não desliza até a runa.
    expect(h0 && heroAt(h0, -45)).toEqual({ x: 78.78125, y: 78.78125 });
    // O rastro do pré-jogo existe, até o primeiro registro.
    const trail = h0 ? trailOf(h0, -45) : [];
    expect(trail).toHaveLength(9);
    expect(trail[0]).toMatchObject({ x: 78.78125, y: 78.78125 });
  });

  it("a morte como intervalo e o herói sumido nela, de volta na fonte", () => {
    const h0 = view.players[0];
    expect(h0?.dead).toEqual([10, 20]);
    expect(h0 && isDeadAt(h0, 15)).toBe(true);
    expect(h0 && isDeadAt(h0, 20)).toBe(false);
    expect(h0 && heroAt(h0, 15)).toBeNull();
    expect(h0 && heroAt(h0, 20)).toEqual({ x: 79.5625, y: 79.5625 });
  });

  it("o segundo de cada nível, o primeiro no pré-jogo", () => {
    expect(view.players[0]?.levels).toEqual([-90, 11]);
    expect(view.players[1]?.levels).toEqual([-90, 20]);
    const h0 = view.players[0];
    expect(h0 && levelAt(h0.levels, 0)).toBe(1);
    expect(h0 && levelAt(h0.levels, 11)).toBe(2);
  });
});
