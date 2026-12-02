import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { commonSequence, guideQuery, guideRefs, parseRecentMatches, recentMatchesQuery } from "./recent";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
const refs = guideRefs(fixture("stratz-guia-tinker-mid.json"), 34);
const matches = parseRecentMatches(fixture("stratz-partidas-tinker-mid.json"), refs, 34);

describe("partidas recentes do topo (guias da STRATZ, Divino e Imortal)", () => {
  it("o guia pede a função e devolve as partidas mais novas primeiro", () => {
    expect(guideQuery(34, 2)).toBe(
      "{ heroStats { guide(heroId: 34, positionId: POSITION_2, take: 10) { heroId guides { matchId steamAccountId createdDateTime } } } }"
    );
    expect(refs).toHaveLength(10);
    expect(refs[0]?.matchId).toBe(9113864738);
  });

  it("os detalhes vêm numa consulta só, um apelido por partida, só com o jogador do guia", () => {
    const q = recentMatchesQuery(refs.slice(0, 2));
    expect(q).toContain(`m0: match(id: 9113864738)`);
    expect(q).toContain(`players(steamAccountId: ${refs[0]?.steamAccountId})`);
    expect(q).toContain("m1: match(id: 9113772027)");
  });

  it("cada partida traz medalha, resultado, KDA, IMP, os 6 itens com o minuto e as habilidades em ordem", () => {
    expect(matches).toHaveLength(10);
    const m = matches[0];
    expect(m).toMatchObject({ id: 9113864738, rank: 80, won: true, kills: 25, deaths: 5, assists: 18, imp: 22, durationSeconds: 2142 });
    expect(m?.items.map(([id]) => id)).toEqual([108, 121, 1, 96, 41, 273]);
    expect(m?.items.every(([, minute]) => minute === null || minute >= 0)).toBe(true);
    expect(m?.skills.slice(0, 3)).toEqual([5150, 5152, 5150]);
  });

  it("nome só de profissional com conta pública; conta anônima nunca mostra nome", () => {
    expect(matches[0]?.pro).toBe("Profissional Teste");
    expect(matches[1]?.pro).toBeNull();
    expect(matches[2]?.pro).toBeNull();
  });

  it("a sequência mais comum dos 10 primeiros pontos, com quantas partidas a seguiram", () => {
    const seq = commonSequence(matches, 10);
    expect(seq?.count).toBe(3);
    expect(seq?.total).toBe(10);
    expect(seq?.skills).toEqual([5150, 1744, 5152, 5152, 5152, 5153, 5152, 5150, 5150, 5150]);
  });

  it("sem partida com 10 pontos não há sequência", () => {
    expect(commonSequence([], 10)).toBeNull();
  });
});

describe("o que a ficha mostra das partidas recentes", () => {
  it("só as do patch atual e só a sequência que se repete", async () => {
    const { recentForPage } = await import("./recent");
    // Patch começando depois das 4 partidas mais velhas do guia: sobram as 6 mais novas.
    const corte = matches[5]?.at ?? 0;
    const vista = recentForPage(matches, corte);
    expect(vista.matches.every((m) => m.at >= corte)).toBe(true);
    expect(vista.matches.length).toBe(matches.filter((m) => m.at >= corte).length);
    expect(vista.skills?.count ?? 0).toBeGreaterThanOrEqual(2);
    // Menos de 3 partidas no patch: o bloco some e a sequência também.
    const poucas = recentForPage(matches, (matches[0]?.at ?? 0) + 1);
    expect(poucas).toEqual({ matches: [], skills: null });
  });
});
