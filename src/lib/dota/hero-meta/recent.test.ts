import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MAX_STORED,
  TOP_PLAYERS,
  guideQuery,
  guideRefs,
  mergeTopMatches,
  parseTopMatches,
  topAccounts,
  topMatchesQuery,
  type RecentMatch,
} from "./recent";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
// Começo do 7.42a na lista da Valve.
const DESDE = Date.parse("2026-11-24T08:00:00Z") / 1000;

describe("quem a STRATZ destaca no guia (Divino e Imortal)", () => {
  const refs = guideRefs(fixture("stratz-guia-tinker-mid.json"), 34);

  it("o guia pede a função e devolve as partidas mais novas primeiro", () => {
    expect(guideQuery(34, 2)).toBe(
      "{ heroStats { guide(heroId: 34, positionId: POSITION_2, take: 10) { heroId guides { matchId steamAccountId createdDateTime } } } }"
    );
    expect(refs).toHaveLength(10);
    expect(refs[0]?.matchId).toBe(9113864738);
  });

  it("as contas do guia, sem repetir, da mais nova para a mais velha, até 8 numa consulta", () => {
    const contas = topAccounts(refs);
    expect(TOP_PLAYERS).toBe(8);
    expect(contas).toEqual([900000001, 900000002, 900000003, 900000004, 900000005, 900000006, 900000007, 900000008]);
    expect(topAccounts(refs, 3)).toEqual([900000001, 900000002, 900000003]);
    expect(topAccounts([], 8)).toEqual([]);
  });
});

describe("a consulta das partidas do topo", () => {
  it("um apelido por conta, só com o herói, a função e o patch, e o jogador filtrado em cada partida", () => {
    const q = topMatchesQuery([111, 222], 34, 2, DESDE);
    expect(q).toContain("p0: player(steamAccountId: 111)");
    expect(q).toContain("p1: player(steamAccountId: 222)");
    expect(q).toContain(`matches(request: {heroIds: [34], positionIds: [POSITION_2], startDateTime: ${DESDE}, take: 20})`);
    expect(q).toContain("players(steamAccountId: 111)");
    expect(q).toContain("players(steamAccountId: 222)");
    expect(q).toContain("stats { itemPurchases { itemId time } }");
  });

  it("nunca passa de 8 contas: com 10 a STRATZ recusa a consulta por ser complexa demais", () => {
    const q = topMatchesQuery([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 34, 2, DESDE);
    expect(q).toContain("p7: player(steamAccountId: 8)");
    expect(q).not.toContain("p8:");
  });
});

describe("leitura das partidas do topo (Tinker no meio, as 8 contas mais novas do guia)", () => {
  const guia = guideRefs(fixture("stratz-guia-topo-tinker-mid.json"), 34);
  const partidas = parseTopMatches(fixture("stratz-topo-tinker-mid.json"), 34, new Set(guia.map((g) => g.matchId)));

  it("vitórias e derrotas, da mais nova para a mais velha, sem repetir partida", () => {
    expect(partidas).toHaveLength(57);
    expect(partidas.filter((m) => m.won)).toHaveLength(41);
    expect(new Set(partidas.map((m) => m.id)).size).toBe(57);
    expect(partidas.map((m) => m.at)).toEqual([...partidas.map((m) => m.at)].sort((a, b) => b - a));
  });

  it("Turbo e partida abaixo de Divino ficam de fora", () => {
    const ids = partidas.map((m) => m.id);
    expect(ids).not.toContain(9114111401); // Turbo
    expect(ids).not.toContain(9107428165); // Turbo
    expect(ids).not.toContain(9114075440); // Ancestral 5
    expect(partidas.every((m) => m.rank === null || m.rank >= 70)).toBe(true);
  });

  it("cada partida traz medalha, resultado, KDA, IMP, os 6 itens com o minuto e as habilidades em ordem", () => {
    const m = partidas[0];
    expect(m).toMatchObject({ id: 9114212656, at: 1796205280, rank: 80, won: false, kills: 1, deaths: 7, assists: 8, imp: -23, durationSeconds: 1881 });
    expect(m?.items).toEqual([
      [41, null],
      [21, null],
      [36, 3],
      [232, 14],
      [108, 28],
      [1, 10],
    ]);
    expect(m?.skills.slice(0, 3)).toEqual([5150, 1744, 5152]);
    expect(m?.skills.length).toBeLessThanOrEqual(10);
  });

  it("nome só de profissional com conta pública; conta anônima nunca mostra nome", () => {
    expect(partidas.find((m) => m.id === 9114183554)?.pro).toBe("Profissional Teste");
    expect(partidas.find((m) => m.id === 9114212656)?.pro).toBeNull();
    expect(partidas.filter((m) => m.pro !== null)).toHaveLength(1);
  });

  it("a partida do guia vem marcada: foi ela que trouxe o jogador", () => {
    const doGuia = partidas.filter((m) => m.guide);
    expect(doGuia).toHaveLength(7);
    expect(doGuia.every((m) => m.won)).toBe(true);
    expect(partidas.filter((m) => m.guide === false)).toHaveLength(50);
  });
});

function partida(id: number, at: number, extra: Partial<RecentMatch> = {}): RecentMatch {
  return { id, at, rank: 80, won: true, kills: 1, deaths: 1, assists: 1, imp: 0, durationSeconds: 1800, items: [], skills: [], pro: null, guide: false, ...extra };
}

describe("guardar as partidas do topo: o que já estava e o que chegou", () => {
  it("junta sem repetir, fica só o patch atual e as mais novas até o limite", () => {
    const guardadas = [partida(1, DESDE + 10), partida(2, DESDE - 10), partida(3, DESDE + 30)];
    const novas = [partida(3, DESDE + 30, { won: false }), partida(4, DESDE + 40)];
    const juntas = mergeTopMatches(guardadas, novas, DESDE, 10);
    expect(juntas.map((m) => m.id)).toEqual([4, 3, 1]);
    expect(juntas.find((m) => m.id === 3)?.won).toBe(false);
    expect(mergeTopMatches(guardadas, novas, DESDE, 2).map((m) => m.id)).toEqual([4, 3]);
    expect(MAX_STORED).toBe(100);
  });

  it("a marca do guia não se perde quando a partida volta sem ela", () => {
    const juntas = mergeTopMatches([partida(7, DESDE + 5, { guide: true })], [partida(7, DESDE + 5, { guide: false })], DESDE);
    expect(juntas).toHaveLength(1);
    expect(juntas[0]?.guide).toBe(true);
  });

  it("partida guardada no formato antigo (sem a marca do guia) sai na primeira junção", () => {
    const antiga: Record<string, unknown> = { ...partida(8, DESDE + 5) };
    delete antiga.guide;
    const juntas = mergeTopMatches([antiga, { lixo: true }], [partida(9, DESDE + 6)], DESDE);
    expect(juntas.map((m) => m.id)).toEqual([9]);
  });
});
