import { describe, expect, it } from "vitest";
import heroesCatalog from "@/data/dota-heroes.json";
import { buildSummary, type MetaSummary } from "../meta/summary";
import { ANTI_MAGE, DAYS, INVOKER, PATCHES } from "../meta/test-fixtures";
import { heroesFromCatalog } from "../meta/view";
import { defaultPosition, heroPositions, heroTrend } from "./hero-view";

const heroes = heroesFromCatalog(heroesCatalog);
const summary = buildSummary(DAYS, PATCHES) as MetaSummary;

describe("o herói em cada função da faixa", () => {
  it("partidas, parte das partidas do herói e a nota de cada função, no período do patch", () => {
    const funcoes = heroPositions(summary, heroes, INVOKER);
    const mid = funcoes.find((f) => f.position === 2);
    expect(mid).toMatchObject({ position: 2, matches: 300, share: 1, letter: "S", open: true });
    expect(mid?.adjustedWinRate).toBeCloseTo(52.5);
    expect(funcoes.find((f) => f.position === 1)).toMatchObject({ matches: 0, open: false });
  });

  it("a função padrão é a mais jogada", () => {
    expect(defaultPosition(heroPositions(summary, heroes, ANTI_MAGE))).toBe(1);
    expect(defaultPosition(heroPositions(summary, heroes, 9998))).toBeNull();
  });
});

describe("tendência por faixa", () => {
  it("uma linha por faixa com resumo, com a vitória ajustada e a linha dos últimos dias", () => {
    const linhas = heroTrend(new Map([["imm", summary], ["la", summary]]), heroes, INVOKER, 2);
    expect(linhas.map((l) => l.faixa)).toEqual(["imm", "la"]);
    expect(linhas[0]?.matches).toBe(300);
    expect(linhas[0]?.adjustedWinRate).toBeCloseTo(52.5);
    expect(linhas[0]?.trend).toHaveLength(14);
  });

  it("faixa em que o herói não jogou a função fica com a linha vazia e sem vitória", () => {
    const [linha] = heroTrend(new Map([["hg", summary]]), heroes, INVOKER, 5);
    expect(linha).toMatchObject({ faixa: "hg", matches: 0, adjustedWinRate: null });
  });
});
