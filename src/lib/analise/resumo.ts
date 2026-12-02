// O resumo da linha de uma pessoa numa partida (ranked importada ou lobby do site), a partir do JSON da OpenDota: o que
// a lista de Minhas partidas e a tendência mostram. A posição vem da estimativa da OpenDota (ou da atribuída no
// matchmaking, na partida do site) e a nota é a do motor de MMR (v5). Regra pura.

import { blendPerf, computeImpact, computePerfScore, normalizeStuns, normalizeWards } from "@/lib/mmr";
import { vitoriaDe, type RankedDaLista } from "./lista";

type Raw = Record<string, unknown>;
export type Funcao = "core" | "suporte";

export interface ResumoPartida {
  dotaMatchId: number;
  accountId: number | null;
  playerSlot: number;
  heroId: number;
  vitoria: boolean | null;
  /** Início em ISO. */
  inicio: string;
  duracaoS: number;
  abates: number;
  mortes: number;
  assistencias: number;
  lastHits: number | null;
  gpm: number | null;
  xpm: number | null;
  patrimonio: number | null;
  posicao: number | null;
  funcao: Funcao | null;
  /** Nota de desempenho do motor de MMR (0 a 1); null até a partida inteira chegar. */
  nota: number | null;
  /** Veio da partida com a análise do replay. */
  analisada: boolean;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const inteiro = (v: unknown): number => Math.max(0, Math.trunc(num(v) ?? 0));
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

/** Os jogadores pela ordem do slot (0 a 4 os Iluminados, 128 a 132 os Temidos). */
export function jogadoresOrdenados(match: Raw): Raw[] {
  const lista = Array.isArray(match.players) ? match.players.filter(isRaw) : [];
  return [...lista].sort((a, b) => (num(a.player_slot) ?? 0) - (num(b.player_slot) ?? 0));
}

export function indiceDaConta(match: Raw, accountId: number): number | null {
  const i = jogadoresOrdenados(match).findIndex((p) => num(p.account_id) === accountId);
  return i >= 0 ? i : null;
}

export function indiceDoSlot(match: Raw, slot: number): number | null {
  const i = jogadoresOrdenados(match).findIndex((p) => num(p.player_slot) === slot);
  return i >= 0 ? i : null;
}

const timeDe = (p: Raw): "radiant" | "dire" => ((num(p.player_slot) ?? 0) < 128 ? "radiant" : "dire");

/** Sem estimativa: no time, os 2 de menor patrimônio são suporte (5 e 4) e os outros, core pela ordem do patrimônio. */
function posicaoPeloPatrimonio(jogadores: Raw[], index: number): number {
  const eu = jogadores[index];
  if (!eu) return 1;
  const time = jogadores.filter((p) => timeDe(p) === timeDe(eu)).sort((a, b) => (num(b.net_worth) ?? 0) - (num(a.net_worth) ?? 0));
  return Math.min(5, time.indexOf(eu) + 1) || 1;
}

/** A posição de 1 a 5: a atribuída no matchmaking, a estimada pela OpenDota ou, sem as duas, pelo patrimônio. */
export function posicaoDe(jogadores: Raw[], index: number, atribuida?: number | null): number {
  if (atribuida && atribuida >= 1 && atribuida <= 5) return atribuida;
  const estimada = num(jogadores[index]?.position_est);
  if (estimada && estimada >= 1 && estimada <= 5) return Math.trunc(estimada);
  return posicaoPeloPatrimonio(jogadores, index);
}

export function funcaoDe(posicao: number): Funcao {
  return posicao >= 4 ? "suporte" : "core";
}

/** A nota v5 do motor de MMR: execução da função (percentis da OpenDota, lutas e wards) misturada ao impacto. */
export function notaDe(jogadores: Raw[], index: number, funcao: Funcao, duracaoS: number): number | null {
  const eu = jogadores[index];
  if (!eu || duracaoS <= 0) return null;
  const minutos = duracaoS / 60;
  const obs = num(eu.obs_placed);
  const sen = num(eu.sen_placed);
  const execucao = computePerfScore(funcao === "suporte" ? "support" : "core", (eu.benchmarks ?? null) as Record<string, { pct?: number | null }> | null, {
    teamfightParticipation: num(eu.teamfight_participation),
    stuns: normalizeStuns(num(eu.stuns), minutos),
    wards: normalizeWards(obs === null && sen === null ? null : (obs ?? 0) + (sen ?? 0), minutos),
  });
  const ka = (p: Raw) => inteiro(p.kills) + inteiro(p.assists);
  const impacto = computeImpact({
    netWorth: num(eu.net_worth),
    killsPlusAssists: ka(eu),
    maxNetWorth: Math.max(1, ...jogadores.map((p) => num(p.net_worth) ?? 0)),
    maxKa: Math.max(1, ...jogadores.map(ka)),
  });
  return blendPerf(execucao, impacto);
}

/** A OpenDota manda o campo version e as séries por minuto só depois de analisar o replay. */
export function partidaAnalisada(match: Raw): boolean {
  return num(match.version) !== null || jogadoresOrdenados(match).some((p) => Array.isArray(p.gold_t) && p.gold_t.length > 1);
}

export function resumoDaPartida(match: Raw, index: number, opts: { accountId: number | null; posicaoAtribuida?: number | null }): ResumoPartida {
  const jogadores = jogadoresOrdenados(match);
  const eu = jogadores[index] ?? {};
  const slot = inteiro(eu.player_slot);
  const duracaoS = inteiro(match.duration ?? eu.duration);
  const posicao = posicaoDe(jogadores, index, opts.posicaoAtribuida);
  const funcao = funcaoDe(posicao);
  const radiantWin = typeof match.radiant_win === "boolean" ? match.radiant_win : typeof eu.radiant_win === "boolean" ? eu.radiant_win : null;
  return {
    dotaMatchId: inteiro(match.match_id),
    accountId: opts.accountId,
    playerSlot: slot,
    heroId: inteiro(eu.hero_id),
    vitoria: vitoriaDe(slot, radiantWin),
    inicio: new Date(inteiro(match.start_time ?? eu.start_time) * 1000).toISOString(),
    duracaoS,
    abates: inteiro(eu.kills),
    mortes: inteiro(eu.deaths),
    assistencias: inteiro(eu.assists),
    lastHits: num(eu.last_hits),
    gpm: num(eu.gold_per_min),
    xpm: num(eu.xp_per_min),
    patrimonio: num(eu.net_worth),
    posicao,
    funcao,
    nota: notaDe(jogadores, index, funcao, duracaoS),
    analisada: partidaAnalisada(match),
  };
}

/** O que a lista já traz: sem patrimônio, posição e nota até a partida inteira chegar. */
export function resumoDaLista(item: RankedDaLista, accountId: number): ResumoPartida {
  return {
    dotaMatchId: item.dotaMatchId,
    accountId,
    playerSlot: item.playerSlot,
    heroId: item.heroId,
    vitoria: item.vitoria,
    inicio: new Date(item.inicio * 1000).toISOString(),
    duracaoS: item.duracaoS,
    abates: item.abates,
    mortes: item.mortes,
    assistencias: item.assistencias,
    lastHits: item.lastHits,
    gpm: item.gpm,
    xpm: item.xpm,
    patrimonio: null,
    posicao: null,
    funcao: null,
    nota: null,
    analisada: false,
  };
}
