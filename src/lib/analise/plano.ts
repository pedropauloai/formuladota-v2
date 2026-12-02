// O plano de cada rodada da importação: de quem renovar a lista e quais ranked buscar inteiras ou pedir a análise do
// replay. A espera entre as idas e os pedidos da análise seguem a mesma regra do placar da galera (party-match-cache.ts).
// Regra pura: o cron e a página decidem com isto e o teste confere sem rede.

import { planRound, type CacheAction, type CacheState } from "@/lib/dota/party-match-cache";
import { ANALISE } from "./config";

const STEAM_BASE = BigInt("76561197960265728");

/** A conta do Dota (32 bits) de um ID da Steam de 64 bits; null quando não é ID da Steam. */
export function contaDaSteam(steamId64: string): number | null {
  if (!/^\d{17}$/.test(steamId64)) return null;
  const conta = BigInt(steamId64) - STEAM_BASE;
  return conta > BigInt(0) && conta < BigInt(4294967295) ? Number(conta) : null;
}

export interface ContaEstado {
  accountId: number;
  listedAt: string | null;
}

/** A lista precisa ir à OpenDota: nunca foi, a Steam vinculada mudou, ou passou do intervalo. */
export function listaVencida(conta: ContaEstado | undefined, accountId: number, nowMs: number, intervaloMs: number): boolean {
  if (!conta || conta.accountId !== accountId || !conta.listedAt) return true;
  return nowMs - Date.parse(conta.listedAt) >= intervaloMs;
}

export interface Assinante {
  userId: string;
  accountId: number;
}

/** As listas desta rodada: quem nunca teve a lista primeiro, depois a mais antiga, até o limite. */
export function listasDaRodada(assinantes: readonly Assinante[], contas: ReadonlyMap<string, ContaEstado>, nowMs: number, max: number, intervaloMs: number = ANALISE.listaCronMs): Assinante[] {
  const idade = (a: Assinante): number => {
    const c = contas.get(a.userId);
    return !c || c.accountId !== a.accountId || !c.listedAt ? Number.POSITIVE_INFINITY : nowMs - Date.parse(c.listedAt);
  };
  return assinantes
    .filter((a) => listaVencida(contas.get(a.userId), a.accountId, nowMs, intervaloMs))
    .sort((a, b) => idade(b) - idade(a) || a.userId.localeCompare(b.userId))
    .slice(0, max);
}

/** A linha de ranked_partidas como o cron lê. */
export interface LinhaRanked {
  dota_match_id: number;
  start_time: string | null;
  duration_s: number | null;
  storage_path: string | null;
  parsed: boolean;
  parse_requested_at: string | null;
  parse_requests: number;
  checked_at: string | null;
  created_at: string;
}

/** O estado da regra do cache; undefined para a linha que nunca foi à OpenDota (a primeira ida é buscar). */
export function estadoDaRanked(row: LinhaRanked): CacheState | undefined {
  if (!row.checked_at) return undefined;
  const inicio = row.start_time ? Date.parse(row.start_time) : Number.NaN;
  return {
    matchId: Number(row.dota_match_id),
    hasData: row.storage_path !== null,
    endedAtMs: Number.isFinite(inicio) && row.duration_s ? inicio + row.duration_s * 1000 : null,
    parsed: row.parsed,
    parseRequestedAt: row.parse_requested_at,
    parseRequests: row.parse_requests,
    checkedAt: row.checked_at,
    createdAt: row.created_at,
  };
}

/** As idas desta rodada: da ranked mais nova para a mais antiga, até o limite. */
export function idasDaRodada(rows: readonly LinhaRanked[], nowMs: number, max: number): { matchId: number; action: CacheAction }[] {
  const ordem = [...rows].sort((a, b) => Date.parse(b.start_time ?? b.created_at) - Date.parse(a.start_time ?? a.created_at));
  const estados = new Map<number, CacheState>();
  for (const row of ordem) {
    const estado = estadoDaRanked(row);
    if (estado) estados.set(estado.matchId, estado);
  }
  return planRound(ordem.map((r) => Number(r.dota_match_id)), estados, nowMs, max);
}
