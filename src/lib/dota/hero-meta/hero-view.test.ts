import { describe, expect, it } from "vitest";
import heroesCatalog from "@/data/dota-heroes.json";
import type { DayStat } from "../meta/days";
import { buildSummary, type MetaSummary } from "../meta/summary";
import { ANTI_MAGE, DAYS, INVOKER, PATCHES, PHANTOM_ASSASSIN, QUEEN_OF_PAIN, SHADOW_FIEND } from "../meta/test-fixtures";
import { heroesFromCatalog } from "../meta/view";
import { defaultPosition, mainRolesByHero, heroPositions, heroTrend } from "./hero-view";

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

describe("as funções de verdade de todos os heróis, para a troca de herói", () => {
  // Crystal Maiden: 30 partidas por dia de suporte 5, 12 de suporte 4 e 2 no meio (menos de 10%: não conta).
  const CRYSTAL_MAIDEN = 5;
  const CM: DayStat[] = [
    [CRYSTAL_MAIDEN, 5, 30, 15],
    [CRYSTAL_MAIDEN, 4, 12, 6],
    [CRYSTAL_MAIDEN, 2, 2, 1],
  ];
  const comCm = buildSummary(
    DAYS.map((d) => ({ day: d.day, stats: [...d.stats, ...CM.map((s): DayStat => [...s])] })),
    PATCHES,
  ) as MetaSummary;

  it("da mais jogada para a menos, só as de 10% ou mais das partidas do herói", () => {
    const todas = mainRolesByHero(comCm, heroes);
    expect(todas[CRYSTAL_MAIDEN]).toEqual([5, 4]);
    expect(todas[INVOKER]).toEqual([2]);
    expect(todas[ANTI_MAGE]).toEqual([1]);
  });

  it("bate com as funções da ficha de cada herói", () => {
    const todas = mainRolesByHero(comCm, heroes);
    for (const id of [CRYSTAL_MAIDEN, INVOKER, ANTI_MAGE, PHANTOM_ASSASSIN, SHADOW_FIEND, QUEEN_OF_PAIN]) {
      const daFicha = heroPositions(comCm, heroes, id)
        .filter((p) => p.main)
        .sort((a, b) => b.matches - a.matches)
        .map((p) => p.position);
      expect(todas[id], String(id)).toEqual(daFicha);
    }
  });

  it("herói fora do catálogo e herói sem partida não entram", () => {
    const todas = mainRolesByHero(comCm, heroes);
    expect(todas[9999]).toBeUndefined();
    expect(todas[34]).toBeUndefined();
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
