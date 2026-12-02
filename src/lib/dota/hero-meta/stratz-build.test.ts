import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildWeekQuery, matchLimitFor, parseBuildWeek, parseMatchupWeek } from "./stratz-build";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));

describe("consulta da build de uma semana", () => {
  it("pede o total no minuto 0, que é o número de partidas (sem agrupar por minuto vem o recorte do minuto 35)", () => {
    const q = buildWeekQuery({ heroId: 34, position: 2, pair: "di", week: "2026-11-26", matchLimit: 10, withMatchups: false });
    expect(q).toContain(
      "total: stats(heroIds: [34], week: 1795651200, bracketBasicIds: [DIVINE_IMMORTAL], positionIds: [POSITION_2], groupByTime: true, maxTime: 0)"
    );
    expect(q).toContain("itens: itemFullPurchase(heroId: 34, week: 1795651200, bracketBasicIds: [DIVINE_IMMORTAL], positionIds: [POSITION_2], matchLimit: 10)");
    expect(q).toContain("rota: laneOutcome(heroId: 34, isWith: false,");
    expect(q).not.toContain("matchUp");
    // A STRATZ devolve os neutros vazios: nem pede.
    expect(q).not.toContain("itemNeutral");
  });

  it("os confrontos vão na mesma chamada da função principal, sem chamada a mais", () => {
    const q = buildWeekQuery({ heroId: 34, position: 2, pair: "la", week: "2026-11-26", matchLimit: 3, withMatchups: true });
    expect(q).toContain("confrontos: matchUp(heroId: 34, week: 1795651200, bracketBasicIds: [LEGEND_ANCIENT], take: 200)");
  });

  it("o corte por célula de minuto cresce com a amostra: amostra pequena precisa de toda célula", () => {
    expect(matchLimitFor(74)).toBe(1);
    expect(matchLimitFor(2600)).toBe(3);
    expect(matchLimitFor(8300)).toBe(8);
    expect(matchLimitFor(60000)).toBe(10);
  });
});

describe("leitura da build de uma semana (o corte antes de guardar)", () => {
  const mid = parseBuildWeek(fixture("stratz-build-tinker-mid-di.json"));

  it("o total é o do minuto 0 e as vitórias vêm junto", () => {
    expect(mid?.matches).toBe(8294);
    expect(mid?.wins).toBe(4068);
  });

  it("guarda só a primeira compra dos itens com 2% ou mais das partidas, minuto a minuto", () => {
    const blink = mid?.items.find(([id]) => id === 1);
    expect(blink?.[1].length).toBe(blink?.[2].length);
    expect(blink?.[2].reduce((s, n) => s + n, 0)).toBe(8214);
    // Consecrated Wraps: 12 compras (0,1%), fica de fora.
    expect(mid?.items.some(([id]) => id === 1856)).toBe(false);
    expect(mid?.items.every(([, minutes]) => minutes.every((m, i) => i === 0 || m > (minutes[i - 1] ?? -99)))).toBe(true);
  });

  it("guarda talentos, primeiro ponto, nível em que maximiza, iniciais, botas e rota contra cada oponente", () => {
    expect(mid?.talents).toContainEqual([1675, 7756, 3804]);
    expect(mid?.maxLevel).toContainEqual([5150, 10, 3650]);
    expect(mid?.firstLevel).toContainEqual([5153, 6, 8140]);
    expect(mid?.starting).toContainEqual([44, 0, 0, 7690, 3779]);
    expect(mid?.boots[0]?.[0]).toBe(29);
    expect(mid?.lane).toContainEqual([84, 31, 6, 14, 11]);
  });

  it("cabe no banco: a semana do Tinker no meio fica abaixo de 30 KB", () => {
    expect(JSON.stringify(mid).length).toBeLessThan(30_000);
  });

  it("resposta sem o total (erro da STRATZ ou herói sem partida) não vira semana", () => {
    expect(parseBuildWeek({ data: { heroStats: { total: [] } } })).toBeNull();
    expect(parseBuildWeek({ errors: [{ message: "x" }] })).toBeNull();
  });
});

describe("leitura dos confrontos de uma semana", () => {
  it("contra e com cada herói: partidas, vitórias e a vantagem da STRATZ", () => {
    const m = parseMatchupWeek(fixture("stratz-confrontos-tinker-di.json"), 34);
    expect(m?.vs).toHaveLength(126);
    expect(m?.vs).toContainEqual([107, 168, 68, -10.32]);
    expect(m?.with).toContainEqual([80, 47, 31, 17.802]);
  });

  it("sem a lista do herói não há confronto", () => {
    expect(parseMatchupWeek({ data: { heroStats: { confrontos: [] } } }, 34)).toBeNull();
  });
});

describe("o que vem do banco", () => {
  it("a semana guardada passa pela checagem e o lixo não", async () => {
    const { isBuildWeekData, isMatchupWeekData } = await import("./stratz-build");
    expect(isBuildWeekData(parseBuildWeek(fixture("stratz-build-tinker-mid-di.json")))).toBe(true);
    expect(isBuildWeekData({ v: 2, matches: 1 })).toBe(false);
    expect(isMatchupWeekData(parseMatchupWeek(fixture("stratz-confrontos-tinker-di.json"), 34))).toBe(true);
    expect(isMatchupWeekData(null)).toBe(false);
  });
});
