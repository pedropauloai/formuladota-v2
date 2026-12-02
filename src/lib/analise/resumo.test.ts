import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blendPerf, computeImpact, computePerfScore, normalizeStuns, normalizeWards } from "@/lib/mmr";
import { lerLista } from "./lista";
import { funcaoDe, indiceDaConta, indiceDoSlot, jogadoresOrdenados, notaDe, posicaoDe, resumoDaLista, resumoDaPartida } from "./resumo";

type Raw = Record<string, unknown>;
// Respostas reais da OpenDota (01/12/2026), partidas do PPA na conta da live.
const fixture = (nome: string): Raw =>
  JSON.parse(readFileSync(new URL(`../dota/__fixtures__/${nome}`, import.meta.url), "utf8")) as Raw;
const partida = fixture("opendota-9112644603-analisada.json");
const semAnalise = fixture("opendota-9112676726-sem-analise.json");
const PPA = 1667196039;

describe("quem é quem na partida", () => {
  it("ordena pelo slot e acha a conta e o slot", () => {
    const jogadores = jogadoresOrdenados(partida);
    expect(jogadores.map((p) => p.player_slot)).toEqual([0, 1, 2, 3, 4, 128, 129, 130, 131, 132]);
    expect(indiceDaConta(partida, PPA)).toBe(5);
    expect(indiceDoSlot(partida, 132)).toBe(9);
    expect(indiceDaConta(partida, 123)).toBeNull();
  });
});

describe("posicaoDe e funcaoDe", () => {
  const jogadores = jogadoresOrdenados(partida);

  it("usa a posição estimada da OpenDota", () => {
    expect(jogadores.map((_, i) => posicaoDe(jogadores, i))).toEqual([2, 1, 3, 4, 5, 1, 4, 3, 2, 5]);
  });

  it("a posição atribuída no matchmaking (partida do site) vence a estimativa", () => {
    expect(posicaoDe(jogadores, 5, 3)).toBe(3);
  });

  it("sem estimativa, os 2 de menor patrimônio do time são suporte (5 e 4) e os outros, core pela ordem do patrimônio", () => {
    const sem = jogadores.map((p) => ({ ...p, position_est: undefined }));
    // Iluminados: 23425 QoP, 22579 LD, 18386 Tide, 17273 Pugna, 13265 Lion.
    expect([0, 1, 2, 3, 4].map((i) => posicaoDe(sem, i))).toEqual([1, 2, 3, 4, 5]);
  });

  it("posição 4 e 5 são suporte; 1 a 3, core", () => {
    expect([1, 2, 3, 4, 5].map(funcaoDe)).toEqual(["core", "core", "core", "suporte", "suporte"]);
  });
});

describe("notaDe (motor de MMR v5)", () => {
  it("é a mesma conta do motor de MMR: execução da função misturada ao impacto", () => {
    const jogadores = jogadoresOrdenados(partida);
    const tinker = jogadores[5] as Raw;
    const minutos = 3052 / 60;
    const nw = jogadores.map((p) => Number(p.net_worth));
    const ka = jogadores.map((p) => Number(p.kills) + Number(p.assists));
    const execucao = computePerfScore("core", tinker.benchmarks as Record<string, { pct: number }>, {
      teamfightParticipation: tinker.teamfight_participation as number,
      stuns: normalizeStuns(tinker.stuns as number, minutos),
      wards: normalizeWards(Number(tinker.obs_placed) + Number(tinker.sen_placed), minutos),
    });
    const impacto = computeImpact({ netWorth: 37620, killsPlusAssists: 38, maxNetWorth: Math.max(...nw), maxKa: Math.max(...ka) });
    expect(notaDe(jogadores, 5, "core", 3052)).toBeCloseTo(blendPerf(execucao, impacto), 6);
  });

  it("o Tinker que mais teve patrimônio e esteve em 93% das lutas tira nota alta", () => {
    expect(notaDe(jogadoresOrdenados(partida), 5, "core", 3052)).toBeGreaterThan(0.85);
  });
});

describe("resumoDaPartida", () => {
  it("resume a linha de quem jogou, com posição, função e nota", () => {
    const r = resumoDaPartida(partida, 5, { accountId: PPA });
    expect(r).toMatchObject({
      dotaMatchId: 9112644603,
      accountId: PPA,
      playerSlot: 128,
      heroId: 34,
      vitoria: true,
      duracaoS: 3052,
      abates: 18,
      mortes: 7,
      assistencias: 20,
      lastHits: 467,
      gpm: 771,
      xpm: 1382,
      patrimonio: 37620,
      posicao: 1,
      funcao: "core",
      analisada: true,
    });
    expect(r.inicio).toBe(new Date(1796088316 * 1000).toISOString());
    expect(r.nota).toBeGreaterThan(0.85);
  });

  it("partida sem a análise do replay também resume, com a nota sem as lutas e as wards", () => {
    const r = resumoDaPartida(semAnalise, 0, { accountId: PPA });
    expect(r).toMatchObject({ dotaMatchId: 9112676726, heroId: 34, vitoria: false, gpm: 677, analisada: false });
    expect(r.nota).not.toBeNull();
  });
});

describe("resumoDaLista", () => {
  it("o resumo que a lista já traz, sem nota e sem posição até a partida inteira chegar", () => {
    const [item] = lerLista([
      { match_id: 9112644603, player_slot: 128, radiant_win: false, lobby_type: 7, duration: 3052, hero_id: 34, start_time: 1796088316, kills: 18, deaths: 7, assists: 20, gold_per_min: 771, xp_per_min: 1382, last_hits: 467, version: 22 },
    ]);
    expect(resumoDaLista(item!, PPA)).toMatchObject({ dotaMatchId: 9112644603, heroId: 34, vitoria: true, gpm: 771, posicao: null, funcao: null, nota: null, patrimonio: null });
  });
});
