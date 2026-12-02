import { describe, expect, it } from "vitest";
import { heroAt, isDeadAt, levelAt, trailOf } from "./positions";
import { REPLAY_VIEW_VERSION, compactReplay, parseReplayView, type ReplayPlayer } from "./replay";

// O segundo de cada nível do Tinker (slot 0) na partida 9112676726, como o STRATZ manda em stats.level: 29 níveis.
const TINKER_LEVELS = [
  -89, 85, 191, 312, 453, 594, 735, 895, 1043, 1125, 1269, 1361, 1432, 1573, 1671, 1687, 1716, 1799, 1869, 1879, 1923,
  1975, 1995, 2138, 2218, 2538, 2705, 2868, 3088,
];

const pos = (time: number, x: number, y: number) => ({ time, x, y });

// Um jogador no formato da resposta do STRATZ, com as formas vistas na 9112676726: o registro do corpo logo depois
// da morte, o buyback já contado no tempo morto (morreu aos 2045, 39 s fora, buyback aos 2085) e o primeiro
// registro na fonte 1 s depois de voltar.
function stratzPlayer(slot: number, extra: Record<string, unknown> = {}) {
  return {
    playerSlot: slot,
    heroId: slot === 0 ? 34 : slot + 1,
    playbackData: {
      playerUpdatePositionEvents: [
        pos(-89, 72, 80), pos(-63, 74, 82), pos(-5, 76, 84), pos(10, 80, 84), pos(11, 82, 84), pos(11, 83, 85),
        pos(20, 84, 86), pos(21, 100, 100), pos(2044, 170, 160), pos(2045, 172, 160), pos(2046, 172, 161), pos(2086, 72, 80), pos(2087, 74, 80),
      ],
      deathEvents: [{ time: 2045, timeDead: 39 }, { time: 2500, timeDead: null }],
      buyBackEvents: [{ time: 2085 }],
    },
    stats: { level: slot === 0 ? TINKER_LEVELS : [] },
    ...extra,
  };
}

const MATCH = {
  id: 9112676726,
  winRates: [0.46, 0.4251, 0.59],
  players: [stratzPlayer(128), stratzPlayer(0)],
};

describe("compactReplay: a reprodução que o navegador recebe", () => {
  const view = compactReplay(MATCH);
  const tinker = view.players[0] as ReplayPlayer;

  it("os jogadores na ordem dos slots, com o herói", () => {
    expect(view.version).toBe(REPLAY_VIEW_VERSION);
    expect(view.players.map((p) => [p.slot, p.heroId])).toEqual([[0, 34], [128, 129]]);
  });

  it("as posições desde a última antes do 0:00, uma por segundo, sem o registro do corpo", () => {
    expect(tinker.t).toEqual([-5, 10, 11, 20, 21, 2044, 2045, 2086, 2087]);
    // No mesmo segundo vale o último registro.
    expect([tinker.x[2], tinker.y[2]]).toEqual([83, 85]);
  });

  it("morto do segundo da morte até o fim do tempo morto, que já conta o buyback; morte sem tempo fica de fora", () => {
    expect(tinker.dead).toEqual([2045, 2084]);
  });

  it("o nível e a chance de vitória como o STRATZ manda (a chance com 3 casas)", () => {
    expect(tinker.levels).toEqual(TINKER_LEVELS);
    expect(view.players[1]?.levels).toBeNull();
    expect(view.winRates).toEqual([0.46, 0.425, 0.59]);
    expect(compactReplay({ ...MATCH, winRates: [0.5, 1.2] }).winRates).toBeNull();
    expect(compactReplay({ ...MATCH, winRates: null }).winRates).toBeNull();
  });

  it("o navegador lê de volta o mesmo que o servidor mandou, e recusa outro formato", () => {
    expect(parseReplayView(JSON.parse(JSON.stringify(view)))).toEqual(view);
    expect(parseReplayView({ ...view, version: REPLAY_VIEW_VERSION + 1 })).toBeNull();
    expect(parseReplayView({ ...view, players: [{ ...tinker, x: [1] }] })).toBeNull();
    expect(parseReplayView(null)).toBeNull();
  });
});

describe("heroAt: onde o herói está no segundo", () => {
  const tinker = compactReplay(MATCH).players[0] as ReplayPlayer;

  it("no 0:00, no último ponto do pré-jogo", () => {
    expect(heroAt(tinker, 0)).toEqual({ x: 76, y: 84 });
  });

  it("entre dois registros de 1 s, anda em linha reta; parado (registro longe no tempo), fica no ponto", () => {
    expect(heroAt(tinker, 10.5)).toEqual({ x: 81.5, y: 84.5 });
    expect(heroAt(tinker, 15)).toEqual({ x: 83, y: 85 });
  });

  it("pulo grande (blink) não vira deslize: fica no ponto até o registro novo", () => {
    expect(heroAt(tinker, 20.5)).toEqual({ x: 84, y: 86 });
    expect(heroAt(tinker, 2044.5)).toEqual({ x: 171, y: 160 });
  });

  it("morto some; de volta e ainda sem registro novo, já aparece na fonte", () => {
    expect(isDeadAt(tinker, 2045)).toBe(true);
    expect(heroAt(tinker, 2060)).toBeNull();
    expect(isDeadAt(tinker, 2084)).toBe(false);
    expect(heroAt(tinker, 2084.5)).toEqual({ x: 72, y: 80 });
  });

  it("o rastro dos últimos segundos, cortado pela morte e pelo pulo", () => {
    expect(trailOf(tinker, 20).map((p) => p.age)).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 0]);
    expect(trailOf(tinker, 20).at(-1)).toMatchObject({ x: 84, y: 86, age: 0 });
    expect(trailOf(tinker, 2088).map((p) => p.age)).toEqual([4, 3, 2, 1, 0]);
    expect(trailOf(tinker, 23).map((p) => p.age)).toEqual([2, 1, 0]);
  });
});

describe("levelAt: o nível exato do STRATZ no segundo", () => {
  it("o Tinker da 9112676726: nível 1 no começo, 6 aos 10:00 e 29 no fim", () => {
    expect(levelAt(TINKER_LEVELS, 0)).toBe(1);
    expect(levelAt(TINKER_LEVELS, 84)).toBe(1);
    expect(levelAt(TINKER_LEVELS, 85)).toBe(2);
    expect(levelAt(TINKER_LEVELS, 600)).toBe(6);
    expect(levelAt(TINKER_LEVELS, 3239)).toBe(29);
    expect(levelAt(null, 600)).toBeNull();
  });
});
