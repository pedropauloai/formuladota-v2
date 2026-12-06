import { describe, expect, it } from "vitest";
import { clock, startOf } from "./instant";
import type { ReplayData, TimelineData } from "./types";

// Só o que startOf lê: a reprodução com o primeiro segundo de cada jogador.
const comReplay = (firsts: (number | null)[]): TimelineData =>
  ({
    replay: {
      players: firsts.map((t) => (t === null ? null : { t: [t], x: [128], y: [128], dead: [], levels: null })),
      positions: true,
      levels: false,
      winRates: null,
    } as ReplayData,
  }) as TimelineData;

describe("clock: o relógio do instante", () => {
  it("754 → 12:34", () => {
    expect(clock(754)).toBe("12:34");
  });

  it("negativo no pré-jogo: a contagem regressiva até o 0:00", () => {
    expect(clock(-90)).toBe("-1:30");
    expect(clock(-30)).toBe("-0:30");
    expect(clock(-0.6)).toBe("-0:01");
    expect(clock(0)).toBe("0:00");
  });
});

describe("startOf: o primeiro segundo da linha do tempo", () => {
  it("sem reprodução começa no 0:00", () => {
    expect(startOf({} as TimelineData)).toBe(0);
    expect(startOf({ replay: null } as TimelineData)).toBe(0);
    expect(startOf({ replay: { players: [], positions: false, levels: false, winRates: null } } as unknown as TimelineData)).toBe(0);
  });

  it("com reprodução sem pré-jogo começa no 0:00", () => {
    expect(startOf(comReplay([0, 0]))).toBe(0);
  });

  it("com pré-jogo começa no primeiro quadro, em segundos inteiros", () => {
    // O .detl da piloto começa em -89,6 s: o slider começa em -90.
    expect(startOf(comReplay([-89.6, -89.6]))).toBe(-90);
    expect(startOf(comReplay([-89.6, 0]))).toBe(-90);
  });

  it("ignora jogador sem reprodução", () => {
    expect(startOf(comReplay([null, -45]))).toBe(-45);
  });
});
