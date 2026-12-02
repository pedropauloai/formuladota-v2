import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adjustedWinRate } from "../meta/scoring";
import { assembleBuild } from "./assemble";
import { guideRefs, parseTopMatches, type RecentMatch } from "./recent";
import { parseBuildWeek, type BuildWeekData } from "./stratz-build";
import type { HeroBuild } from "./assemble";
import type { ItemStat } from "./assemble-items";
import { MIN_ORDER_WIN, MIN_PATH, PATH_FILL_SHARE, itemPath, skillOrders, topForPage } from "./top";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
const DESDE = Date.parse("2026-11-24T08:00:00Z") / 1000;

const Q = 5150;
const W = 5152;
const E = 1744;
const R = 5153;
const MAIS_JOGADA = [Q, E, W, W, W, R, W, Q, Q, Q];
const OUTRA = [W, Q, W, E, W, R, W, Q, Q, Q];

let id = 0;
function partida(skills: number[], won: boolean, extra: Partial<RecentMatch> = {}): RecentMatch {
  id += 1;
  return { id, at: DESDE + id, rank: 80, won, kills: 0, deaths: 0, assists: 0, imp: 0, durationSeconds: 1800, items: [], skills, pro: null, guide: false, ...extra };
}
const repetir = (n: number, fn: (i: number) => RecentMatch): RecentMatch[] => Array.from({ length: n }, (_, i) => fn(i));

describe("ordem das habilidades do topo (10 primeiros pontos)", () => {
  it("a mais jogada: a sequência que mais se repete, com quantas partidas a seguiram", () => {
    const ordens = skillOrders([...repetir(6, (i) => partida(MAIS_JOGADA, i < 3)), ...repetir(4, () => partida(OUTRA, true))]);
    expect(ordens.played).toEqual({ skills: MAIS_JOGADA, matches: 6, wins: 3 });
    expect(ordens.total).toBe(10);
  });

  it("no empate, a mais jogada é a da partida mais nova", () => {
    const ordens = skillOrders([partida(OUTRA, true), partida(OUTRA, true), partida(MAIS_JOGADA, false), partida(MAIS_JOGADA, false)]);
    expect(ordens.played?.skills).toEqual(MAIS_JOGADA);
  });

  it("sequência que não se repete não vira mais jogada", () => {
    expect(skillOrders([partida(MAIS_JOGADA, true), partida(OUTRA, true)]).played).toBeNull();
  });

  it("partida com menos de 10 pontos fica fora da conta", () => {
    const ordens = skillOrders([partida(MAIS_JOGADA, true), partida(MAIS_JOGADA, true), partida(MAIS_JOGADA.slice(0, 9), true)]);
    expect(ordens.total).toBe(2);
    expect(ordens.played?.matches).toBe(2);
  });

  it("a que mais vence: maior vitória ajustada entre as sequências com 5 partidas ou mais", () => {
    const lista = [...repetir(20, (i) => partida(MAIS_JOGADA, i < 10)), ...repetir(12, (i) => partida(OUTRA, i < 11))];
    const ordens = skillOrders(lista);
    expect(MIN_ORDER_WIN).toBe(5);
    expect(ordens.played?.skills).toEqual(MAIS_JOGADA);
    expect(ordens.wins).toEqual({ skills: OUTRA, matches: 12, wins: 11 });
  });

  it("sequência com menos de 5 partidas não disputa a que mais vence, mesmo vencendo todas", () => {
    const lista = [...repetir(10, (i) => partida(MAIS_JOGADA, i < 6)), ...repetir(4, () => partida(OUTRA, true))];
    expect(skillOrders(lista).wins?.skills).toEqual(MAIS_JOGADA);
  });

  it("a vitória que trouxe o jogador (a do guia) não entra na conta da que mais vence", () => {
    // Cinco vitórias de guia não bastam: sem elas a sequência fica sem partida para disputar.
    const lista = [...repetir(10, (i) => partida(MAIS_JOGADA, i < 6)), ...repetir(5, () => partida(OUTRA, true, { guide: true }))];
    const ordens = skillOrders(lista);
    expect(ordens.wins?.skills).toEqual(MAIS_JOGADA);
    expect(ordens.wins).toEqual({ skills: MAIS_JOGADA, matches: 10, wins: 6 });
  });

  it("a ordem real do Tinker no meio: a mais jogada também é a que mais vence", () => {
    const guia = guideRefs(fixture("stratz-guia-topo-tinker-mid.json"), 34);
    const partidas = parseTopMatches(fixture("stratz-topo-tinker-mid.json"), 34, new Set(guia.map((g) => g.matchId)));
    const ordens = skillOrders(partidas);
    expect(ordens.total).toBe(57);
    expect(ordens.played).toEqual({ skills: MAIS_JOGADA, matches: 18, wins: 15 });
    // Sem as partidas do guia: 16 partidas, 13 vitórias.
    expect(ordens.wins).toEqual({ skills: MAIS_JOGADA, matches: 16, wins: 13 });
  });
});

describe("o que a ficha mostra das partidas do topo", () => {
  const lista = [partida(MAIS_JOGADA, true, { at: DESDE - 100 }), ...repetir(5, (i) => partida(MAIS_JOGADA, i % 2 === 0, { at: DESDE + 100 + i }))];

  it("só as do patch atual, da mais nova para a mais velha, até o limite", () => {
    const vista = topForPage(lista, DESDE, 3);
    expect(vista.matches.map((m) => m.at)).toEqual([DESDE + 104, DESDE + 103, DESDE + 102]);
    expect(vista.orders?.total).toBe(5);
    expect(vista.orders?.played?.matches).toBe(5);
  });

  it("menos de 3 partidas no patch: o bloco some e a ordem também", () => {
    expect(topForPage(lista, DESDE + 103, 10)).toEqual({ matches: [], orders: null });
  });
});

describe("itens principais da build do topo (Tinker no meio, Divino e Imortal)", () => {
  const mid = parseBuildWeek(fixture("stratz-build-tinker-mid-di.json")) as BuildWeekData;
  const caminho = itemPath(assembleBuild(mid, 34));

  it("os comprados em mais da metade das partidas, na ordem do minuto mediano da compra", () => {
    expect(caminho.map((i) => i.itemId)).toEqual([259, 1, 232, 108]); // Kaya, Blink, Aether Lens, Aghanim's
    expect(caminho.map((i) => i.minute)).toEqual([7, 11, 19, 21]);
    expect(caminho.every((i) => i.core && i.share >= 0.5)).toBe(true);
  });

  it("cada item com a % de compra e a vitória de quem comprou, ajustada à amostra", () => {
    const blink = mid.items.find(([itemId]) => itemId === 1);
    const n = blink?.[2].reduce((s, v) => s + v, 0) ?? 0;
    const w = blink?.[3].reduce((s, v) => s + v, 0) ?? 0;
    const item = caminho.find((i) => i.itemId === 1);
    expect(item?.share).toBeCloseTo(n / mid.matches, 9);
    expect(item?.winRate).toBeCloseTo(adjustedWinRate(w, n, (mid.wins / mid.matches) * 100), 6);
  });

  it("herói de poucos itens da maioria (suporte): o caminho completa com os mais comprados, sem a borda dourada", () => {
    const item = (itemId: number, minute: number, share: number): ItemStat => ({
      itemId, matches: Math.round(share * 1000), share, minute, core: share >= 0.5, winRate: 50, early: null, late: null,
    });
    const build = {
      phases: {
        comeco: [item(36, 5, 0.22), item(244, 7, 0.47)],
        meio: [item(1, 18, 0.78), item(232, 23, 0.25), item(102, 26, 0.16)],
        fim: [item(108, 33, 0.16)],
      },
    } as unknown as HeroBuild;
    expect(MIN_PATH).toBe(4);
    expect(PATH_FILL_SHARE).toBe(0.25);
    const caminho = itemPath(build);
    // Blink é o único da maioria; Wind Lace (47%) e Aether Lens (25%) completam; os de menos de 25% ficam fora.
    expect(caminho.map((i) => [i.itemId, i.core])).toEqual([
      [244, false],
      [1, true],
      [232, false],
    ]);
  });

  it("com pouca amostra (Tinker de carry): os itens da maioria, sem vitória", () => {
    const carry = parseBuildWeek(fixture("stratz-build-tinker-carry-di.json")) as BuildWeekData;
    const itens = itemPath(assembleBuild(carry, 34));
    expect(itens.length).toBeGreaterThan(0);
    expect(itens.every((i) => i.winRate === null)).toBe(true);
    expect(itens.map((i) => i.minute)).toEqual([...itens.map((i) => i.minute)].sort((a, b) => a - b));
  });
});
