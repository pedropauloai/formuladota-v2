import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { partyMatchHref } from "./match-href";
import { buildPartyScoreboard, matchAccounts, ppaAccountIn, type PartyScoreboardContext } from "./party-scoreboard";

// Respostas reais do OpenDota /matches/{id} (01/12/2026), partidas da party do PPA na conta da live
// (1667196039): 9112676726 antes da análise do replay e 9112644603 depois dela.
const fixture = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8")) as Record<string, unknown>;
const SEM_ANALISE = fixture("opendota-9112676726-sem-analise.json");
const ANALISADA = fixture("opendota-9112644603-analisada.json");

const CONTA_DA_LIVE = 1667196039;
const ALBINO = 102908703;
const ANONIMO = 4294967295;

const ctx = (over: Partial<PartyScoreboardContext> = {}): PartyScoreboardContext => ({
  userByAccount: new Map([[ALBINO, "u-albino"]]),
  identities: new Map([["u-albino", { name: "Albino no site", avatarUrl: "https://cdn.exemplo/albino.png" }]]),
  levels: new Map([["u-albino", { level: 7, pct: 0.5 }]]),
  owner: { accountId: CONTA_DA_LIVE, userId: "u-ppa", name: "PPA", avatarUrl: "/loja/ppa-avatar-256.webp" },
  ...over,
});

describe("placar de uma partida com a galera, a partir do JSON do OpenDota", () => {
  it("sem a análise do replay: mostra heróis, KDA, itens, ouro e XP, e só as abas que têm dado", () => {
    const v = buildPartyScoreboard(SEM_ANALISE, ctx());
    expect(v.dotaMatchId).toBe("9112676726");
    expect(v.parsed).toBe(false);
    expect(v.radiantWin).toBe(false);
    expect([v.radiantScore, v.direScore]).toEqual([44, 53]);
    expect(v.durationMin).toBe(54);
    expect(v.startTime).toBe(1796092021);
    expect(v.players).toHaveLength(10);
    expect(v.players.slice(0, 5).every((p) => p.team === "radiant")).toBe(true);

    const ppa = v.players[0]!;
    expect([ppa.name, ppa.avatar, ppa.userId]).toEqual(["PPA", "/loja/ppa-avatar-256.webp", "u-ppa"]);
    expect([ppa.kills, ppa.deaths, ppa.assists, ppa.netWorth, ppa.heroId]).toEqual([17, 12, 10, 28777, 34]);
    expect(ppa.inventory).toHaveLength(6);
    expect(ppa.gpm).toBeGreaterThan(0);
    expect(ppa.xpm).toBeGreaterThan(0);

    expect(v.tabs).toEqual(["overview", "builds", "draft", "benchmarks"]);
    // Sem série por minuto não há linha do tempo; o minimapa é o do patch da partida (7.42).
    expect(v.timeline).toBeNull();
    expect(v.minimap).toBe("/dota/minimap/minimap-742-inteiro.jpg");
  });

  it("depois da análise: abre todas as abas, menos a de MMR", () => {
    const v = buildPartyScoreboard(ANALISADA, ctx());
    expect(v.parsed).toBe(true);
    expect(v.tabs).toEqual([
      "overview",
      "performance",
      "graphs",
      "builds",
      "combat",
      "maps",
      "presence",
      "teamfights",
      "objectives",
      "draft",
      "benchmarks",
    ]);
    expect(v.advantage.minutes.length).toBeGreaterThan(40);
    expect(v.wards.length).toBeGreaterThan(0);
    expect(v.teamfights).toHaveLength(13);
    expect(v.objectives.length).toBeGreaterThan(0);
    expect(v.heatmaps.filter((h) => h.hasData)).toHaveLength(10);
    // A linha do tempo da aba Gráficos sai do mesmo JSON, com o nome do site de cada um.
    expect(v.timeline?.players).toHaveLength(10);
    expect(v.timeline?.players[5]?.name).toBe("PPA");
    expect(v.timeline?.minimap.src).toBe("/dota/minimap/minimap-742-inteiro.jpg");
    // O PPA jogou pelos Temidos e ganhou.
    const ppa = v.players[5]!;
    expect([ppa.name, ppa.team, ppa.isWinner]).toEqual(["PPA", "dire", true]);
  });

  it("nada de MMR: sem medalha, sem MMR da temporada e sem o ganho da partida", () => {
    const v = buildPartyScoreboard(ANALISADA, ctx());
    expect(v.tabs).not.toContain("mmr");
    expect(v.players.every((p) => p.mmr === null && p.position === null && p.mmrChange === null)).toBe(true);
  });

  it("quem tem a Steam vinculada aparece com o nome, a foto e o nível do site", () => {
    const albino = buildPartyScoreboard(SEM_ANALISE, ctx()).players[1]!;
    expect([albino.name, albino.avatar, albino.userId, albino.accountLevel]).toEqual([
      "Albino no site",
      "https://cdn.exemplo/albino.png",
      "u-albino",
      7,
    ]);
    expect(albino.profileHref).toBe("/perfil/u/u-albino");
  });

  it("quem não tem conta no site fica com o nome do OpenDota, sem foto nem nível", () => {
    const titico = buildPartyScoreboard(SEM_ANALISE, ctx()).players[2]!;
    expect([titico.name, titico.avatar, titico.userId, titico.accountLevel, titico.profileHref]).toEqual([
      "Titico",
      null,
      null,
      null,
      null,
    ]);
  });

  it("jogador anônimo aparece como anônimo e nunca vira conta do site", () => {
    const players = (SEM_ANALISE.players as Record<string, unknown>[]).map((p, i) =>
      i === 9 ? { ...p, account_id: ANONIMO, personaname: undefined } : p
    );
    const match = { ...SEM_ANALISE, players };
    expect(matchAccounts(match)).not.toContain(ANONIMO);
    const v = buildPartyScoreboard(match, ctx({ userByAccount: new Map([[ANONIMO, "u-intruso"]]) }));
    expect([v.players[9]!.name, v.players[9]!.userId]).toEqual(["Jogador anônimo", null]);
  });

  it("a conta da live é o PPA mesmo vinculada a outra pessoa, como no resumo da coluna da direita", () => {
    const v = buildPartyScoreboard(SEM_ANALISE, ctx({ userByAccount: new Map([[CONTA_DA_LIVE, "u-outro"]]) }));
    expect(v.players[0]!.userId).toBe("u-ppa");
  });

  it("sem o PPA na partida, ninguém vira PPA", () => {
    const v = buildPartyScoreboard(SEM_ANALISE, ctx({ owner: null }));
    expect([v.players[0]!.name, v.players[0]!.userId]).toEqual(["n tenho inimigos", null]);
  });
});

describe("quem jogou", () => {
  it("as contas da Steam da partida, sem as anônimas", () => {
    expect(matchAccounts(SEM_ANALISE)).toHaveLength(10);
    expect(matchAccounts(SEM_ANALISE)).toContain(CONTA_DA_LIVE);
  });

  it("o PPA é a primeira conta dele que aparece na partida: as próprias antes das emprestadas", () => {
    const ordem = [1123609219, 201687094, CONTA_DA_LIVE, 1865993258];
    expect(ppaAccountIn(SEM_ANALISE, ordem)).toBe(CONTA_DA_LIVE);
    expect(ppaAccountIn(SEM_ANALISE, [1123609219])).toBeNull();
    const players = (SEM_ANALISE.players as Record<string, unknown>[]).map((p, i) =>
      i === 7 ? { ...p, account_id: 1865993258 } : p
    );
    expect(ppaAccountIn({ ...SEM_ANALISE, players }, ordem)).toBe(CONTA_DA_LIVE);
    expect(ppaAccountIn({ ...SEM_ANALISE, players }, [1865993258, CONTA_DA_LIVE])).toBe(1865993258);
  });
});

describe("o link das partidas com a galera", () => {
  it("abre o placar do site pelo ID da Valve", () => {
    expect(partyMatchHref(9112676726)).toBe("/partida/historico/9112676726");
    expect(partyMatchHref("9112644603")).toBe("/partida/historico/9112644603");
  });
});
