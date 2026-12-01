// Regras do cache do OpenDota das partidas com a galera (party_match_raw, migration 214), que o placar
// próprio do site lê. O cron de cada minuto guarda a resposta de /matches/{id}, pede uma vez a análise
// do replay (POST /request/{id}) e busca de novo até ela chegar. Regra pura: o cron decide com isto e o
// teste confere sem rede.
//
// A análise do OpenDota roda uma vez só por pedido e falha se o replay ainda não estiver na Valve, por
// isso o pedido espera 5 minutos depois do fim da partida e se repete de hora em hora, até 3 vezes.

import type { Json } from "@/types/database";

/** Idas ao OpenDota por rodada do cron (30 s de limite): o que sobra vai na rodada seguinte. */
export const IDAS_POR_RODADA = 3;
/** Menor espera entre duas idas para a mesma partida; depois ela dobra (2, 4, 8, 16 minutos...). */
export const ESPERA_MINIMA_MS = 2 * 60_000;
/** O replay chega na Valve alguns minutos depois do fim da partida. */
export const REPLAY_PRONTO_MS = 5 * 60_000;
/** A Valve guarda o replay de partida comum por pelo menos 7 semanas (medido); 6 deixam folga. */
export const REPLAY_EXPIRA_MS = 42 * 24 * 60 * 60_000;
/** Sem a análise uma hora depois do pedido, pede de novo. */
export const PEDIR_DE_NOVO_MS = 60 * 60_000;
export const MAX_PEDIDOS = 3;
/** Sem o JSON um dia depois de ver a partida (ID errado, partida que o OpenDota não tem): desiste. */
export const DESISTE_SEM_DADO_MS = 24 * 60 * 60_000;

/** O estado de uma partida no cache como o cron lê, sem o JSON inteiro. */
export interface CacheState {
  matchId: number;
  hasData: boolean;
  /** Fim da partida em ms (start_time + duration do JSON); null sem o JSON. */
  endedAtMs: number | null;
  parsed: boolean;
  parseRequestedAt: string | null;
  parseRequests: number;
  checkedAt: string;
  createdAt: string;
}

export type CacheAction = "buscar" | "pedir_analise";

export type CacheOutcome =
  | { kind: "partida"; data: Record<string, unknown> }
  | { kind: "ainda_nao" }
  | { kind: "pedido_aceito" }
  | { kind: "falhou"; error: string };

/** As colunas que mudam depois de uma ida ao OpenDota (o upsert não toca nas outras). */
export interface PartyMatchRawPatch {
  dota_match_id: number;
  checked_at: string;
  data?: Json;
  parsed?: boolean;
  fetched_at?: string;
  parse_requested_at?: string;
  parse_requests?: number;
}

/** A linha como o cron lê: o JSON só nos campos de que a regra precisa (data->match_id, start_time, duration). */
export interface CacheRow {
  dota_match_id: number;
  parsed: boolean;
  parse_requested_at: string | null;
  parse_requests: number;
  checked_at: string;
  created_at: string;
  match_id: unknown;
  start_time: unknown;
  duration: unknown;
}

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** O OpenDota só manda o campo version depois de analisar o replay. */
export function isParsedMatch(data: unknown): boolean {
  return finite(record(data)?.version) !== null;
}

/** A resposta serve quando é a partida pedida com os 10 jogadores (sem eles, ainda está no ar ou indexando). */
export function completeMatch(data: unknown, matchId: number): Record<string, unknown> | null {
  const m = record(data);
  if (!m || finite(m.match_id) !== matchId) return null;
  return Array.isArray(m.players) && m.players.length === 10 ? m : null;
}

export function cacheStateFromRow(row: CacheRow): CacheState {
  const start = finite(row.start_time);
  const duration = finite(row.duration);
  return {
    matchId: Number(row.dota_match_id),
    hasData: row.match_id !== null && row.match_id !== undefined,
    endedAtMs: start !== null && duration !== null ? (start + duration) * 1000 : null,
    parsed: row.parsed,
    parseRequestedAt: row.parse_requested_at,
    parseRequests: row.parse_requests,
    checkedAt: row.checked_at,
    createdAt: row.created_at,
  };
}

function replayAvailable(s: CacheState, nowMs: number): boolean {
  if (s.endedAtMs === null) return true;
  const age = nowMs - s.endedAtMs;
  return age >= REPLAY_PRONTO_MS && age <= REPLAY_EXPIRA_MS;
}

/** A próxima ida ao OpenDota desta partida agora, ou null quando não é hora (ou não há mais o que fazer). */
export function nextAction(s: CacheState | undefined, nowMs: number): CacheAction | null {
  if (!s) return "buscar";
  if (s.parsed) return null;
  const checked = Date.parse(s.checkedAt);
  const requested = s.parseRequestedAt === null ? null : Date.parse(s.parseRequestedAt);
  // A espera dobra a cada ida desde o marco: a partida entrar no cache ou o último pedido de análise.
  if (nowMs - checked < Math.max(ESPERA_MINIMA_MS, checked - (requested ?? Date.parse(s.createdAt)))) return null;
  if (!s.hasData) return nowMs - Date.parse(s.createdAt) < DESISTE_SEM_DADO_MS ? "buscar" : null;
  if (requested !== null && nowMs - requested < PEDIR_DE_NOVO_MS) return "buscar";
  // Esgotados os pedidos, fica o que o OpenDota já mandou (heróis, KDA, itens, ouro e XP).
  if (s.parseRequests >= MAX_PEDIDOS) return null;
  return replayAvailable(s, nowMs) ? "pedir_analise" : null;
}

/** As idas desta rodada: da partida mais nova para a mais antiga, até o limite. */
export function planRound(
  matchIds: readonly number[],
  states: ReadonlyMap<number, CacheState>,
  nowMs: number,
  max = IDAS_POR_RODADA
): { matchId: number; action: CacheAction }[] {
  const plan: { matchId: number; action: CacheAction }[] = [];
  for (const matchId of matchIds) {
    if (plan.length >= max) break;
    const action = nextAction(states.get(matchId), nowMs);
    if (action) plan.push({ matchId, action });
  }
  return plan;
}

/** O que gravar depois da ida: a falha e a partida ainda ausente só marcam a hora da tentativa. */
export function rowPatch(matchId: number, state: CacheState | undefined, outcome: CacheOutcome, nowIso: string): PartyMatchRawPatch {
  const base: PartyMatchRawPatch = { dota_match_id: matchId, checked_at: nowIso };
  if (outcome.kind === "partida") {
    return { ...base, data: outcome.data as Json, parsed: isParsedMatch(outcome.data), fetched_at: nowIso };
  }
  if (outcome.kind === "pedido_aceito") {
    return { ...base, parse_requested_at: nowIso, parse_requests: (state?.parseRequests ?? 0) + 1 };
  }
  return base;
}
