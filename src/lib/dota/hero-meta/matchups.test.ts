import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adjustedWinRate } from "../meta/scoring";
import { assembleMatchups, sumMatchupWeeks } from "./matchups";
import { parseBuildWeek, parseMatchupWeek, type MatchupWeekData } from "./stratz-build";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
const semana = parseMatchupWeek(fixture("stratz-confrontos-tinker-di.json"), 34) as MatchupWeekData;
const rota = parseBuildWeek(fixture("stratz-build-tinker-mid-di.json"))?.lane ?? null;

describe("confrontos do herói", () => {
  it("só entra oponente com 150 partidas ou mais em Divino e Imortal, com a vantagem ajustada à amostra", () => {
    const m = assembleMatchups(semana, rota, "di");
    expect(m.minimum).toBe(150);
    const todos = [...m.hard, ...m.easy];
    expect(todos.every((r) => r.matches >= 150)).toBe(true);
    const somaN = semana.vs.reduce((s, r) => s + r[1], 0);
    const somaW = semana.vs.reduce((s, r) => s + r[2], 0);
    const media = (somaW / somaN) * 100;
    const pior = m.hard[0];
    const linha = semana.vs.find((r) => r[0] === pior?.heroId);
    expect(pior?.advantage).toBeCloseTo(adjustedWinRate(linha?.[2] ?? 0, linha?.[1] ?? 0, media) - media, 6);
    expect(m.hard.every((r) => r.advantage < 0)).toBe(true);
    expect(m.easy.every((r) => r.advantage > 0)).toBe(true);
  });

  it("difícil contra em ordem da pior vantagem; fácil contra da melhor", () => {
    const m = assembleMatchups(semana, rota, "di");
    expect(m.hard.map((r) => r.advantage)).toEqual([...m.hard.map((r) => r.advantage)].sort((a, b) => a - b));
    expect(m.easy.map((r) => r.advantage)).toEqual([...m.easy.map((r) => r.advantage)].sort((a, b) => b - a));
  });

  it("nas outras faixas o corte é de 500 partidas", () => {
    const m = assembleMatchups(semana, rota, "la");
    expect(m.minimum).toBe(500);
    expect([...m.hard, ...m.easy, ...m.with].every((r) => r.matches >= 500)).toBe(true);
  });

  it("a rota contra o oponente entra quando tem amostra", () => {
    const m = assembleMatchups(semana, rota, "di");
    const comRota = [...m.hard, ...m.easy].filter((r) => r.lane !== null);
    expect(comRota.length).toBeGreaterThan(0);
    for (const r of comRota) {
      expect((r.lane?.win ?? 0) + (r.lane?.draw ?? 0) + (r.lane?.loss ?? 0)).toBeCloseTo(1, 6);
    }
  });

  it("soma as semanas por oponente", () => {
    const soma = sumMatchupWeeks([semana, semana]);
    expect(soma?.vs.find((r) => r[0] === 107)?.[1]).toBe(168 * 2);
    expect(sumMatchupWeeks([])).toBeNull();
  });
});
