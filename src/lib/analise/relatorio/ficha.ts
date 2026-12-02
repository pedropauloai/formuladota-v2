// A ficha de uma pessoa numa partida: o que as regras do relatório leem, montado uma vez do JSON da OpenDota. A linha
// do tempo é a mesma do placar (mortes com o preço, lutas, séries por minuto, recompras e objetivos); sem a análise do
// replay ela é null e só as regras da partida toda rodam.

import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import type { Team, TimelineData } from "@/lib/dota/timeline/types";
import { faixaFromRankTier, type Faixa } from "@/lib/dota/hero-meta/faixas";
import { vitoriaDe } from "../lista";
import { funcaoDe, jogadoresOrdenados, notaDe, posicaoDe, type Funcao } from "../resumo";

type Raw = Record<string, unknown>;

export interface Ficha {
  matchId: string;
  fonte: "ranked" | "liga";
  /** Na ordem do slot, a mesma da linha do tempo. */
  index: number;
  jogadores: Raw[];
  eu: Raw;
  time: Team;
  heroiId: number;
  posicao: number;
  funcao: Funcao;
  faixa: Faixa | null;
  vitoria: boolean | null;
  duracaoS: number;
  minutos: number;
  /** A partida tem as séries por minuto (análise do replay). */
  analisada: boolean;
  linha: TimelineData | null;
  /** As lutas como a OpenDota manda (a lista de jogadores de cada uma segue a ordem de match.players). */
  lutas: Raw[];
  /** A posição da pessoa em match.players, a ordem dos jogadores dentro de cada luta. */
  ordemOriginal: number;
  /** O time de cada jogador de match.players, na ordem original. */
  timesOriginais: Team[];
  nota: number | null;
  kda: [number, number, number];
  gpm: number | null;
  xpm: number | null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const timeDoSlot = (slot: number): Team => (slot < 128 ? "radiant" : "dire");

export function montarFicha(match: Raw, index: number, opts: { fonte: "ranked" | "liga"; posicaoAtribuida?: number | null }): Ficha {
  const jogadores = jogadoresOrdenados(match);
  const eu = jogadores[index] ?? {};
  const originais = Array.isArray(match.players) ? match.players.filter(isRaw) : [];
  const slot = num(eu.player_slot) ?? 0;
  const duracaoS = Math.max(0, Math.trunc(num(match.duration) ?? num(eu.duration) ?? 0));
  const posicao = posicaoDe(jogadores, index, opts.posicaoAtribuida);
  const funcao = funcaoDe(posicao);
  const linha = buildTimeline(sourceFromMatch(match, new Map()));
  const radiantWin = typeof match.radiant_win === "boolean" ? match.radiant_win : typeof eu.radiant_win === "boolean" ? eu.radiant_win : null;
  return {
    matchId: String(Math.trunc(num(match.match_id) ?? 0)),
    fonte: opts.fonte,
    index,
    jogadores,
    eu,
    time: timeDoSlot(slot),
    heroiId: Math.trunc(num(eu.hero_id) ?? 0),
    posicao,
    funcao,
    faixa: faixaFromRankTier(num(eu.rank_tier)),
    vitoria: vitoriaDe(slot, radiantWin),
    duracaoS,
    minutos: duracaoS / 60,
    analisada: linha !== null,
    linha,
    lutas: Array.isArray(match.teamfights) ? match.teamfights.filter(isRaw) : [],
    ordemOriginal: originais.indexOf(eu),
    timesOriginais: originais.map((p) => timeDoSlot(num(p.player_slot) ?? 0)),
    nota: notaDe(jogadores, index, funcao, duracaoS),
    kda: [Math.trunc(num(eu.kills) ?? 0), Math.trunc(num(eu.deaths) ?? 0), Math.trunc(num(eu.assists) ?? 0)],
    gpm: num(eu.gold_per_min),
    xpm: num(eu.xp_per_min),
  };
}
