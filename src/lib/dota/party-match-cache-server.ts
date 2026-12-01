// Tarefa do cron do site que mantém o cache do OpenDota das partidas com a galera (party_match_raw): lê
// as partidas registradas no painel da fila, faz as idas da rodada que party-match-cache.ts decide e
// grava o que voltou. Service role: party_participacoes só abre para o próprio jogador e o admin, e só o
// servidor grava o cache. Falha do OpenDota fica no resultado (tenta de novo depois); falha do banco lança.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { PARTY_MATCHES_CACHED } from "@/lib/loja/owner-proof-data";
import { isOpenDotaPending, openDotaFetch } from "./opendota-fetch";
import {
  cacheStateFromRow,
  completeMatch,
  isParsedMatch,
  planRound,
  rowPatch,
  type CacheAction,
  type CacheOutcome,
  type CacheRow,
  type CacheState,
} from "./party-match-cache";

// Até 3 tentativas por ida (429 e 5xx) com 7 s cada: as idas da rodada correm juntas e cabem nos 30 s.
const FETCH_TIMEOUT_MS = 7_000;

export interface PartyCacheRound {
  idas: number;
  guardadas: number;
  analisadas: number;
  pedidos: number;
  falhas: number;
}

/** As últimas partidas registradas com o ID, a mais nova primeiro (as que as listas do site mostram). */
async function registeredMatchIds(limit = PARTY_MATCHES_CACHED): Promise<number[]> {
  const { data, error } = await createServiceClient()
    .from("party_participacoes")
    .select("dota_match_id")
    .eq("is_test", false)
    .eq("kind", "jogou")
    .not("dota_match_id", "is", null)
    .order("played_at", { ascending: false })
    .limit(limit * 6);
  if (error) throw new Error(`ler as partidas da party falhou: ${error.message}`);
  const ids = [...new Set((data ?? []).map((r) => Number(r.dota_match_id)).filter((id) => id > 0))];
  return ids.slice(0, limit);
}

/** O estado de cada partida no cache, sem trazer o JSON inteiro (só match_id, start_time e duration). */
async function readStates(ids: number[]): Promise<Map<number, CacheState>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await createServiceClient()
    .from("party_match_raw")
    .select(
      "dota_match_id, parsed, parse_requested_at, parse_requests, checked_at, created_at, match_id:data->match_id, start_time:data->start_time, duration:data->duration"
    )
    .in("dota_match_id", ids);
  if (error) throw new Error(`ler o cache das partidas falhou: ${error.message}`);
  const states = ((data ?? []) as unknown as CacheRow[]).map(cacheStateFromRow);
  return new Map(states.map((s) => [s.matchId, s]));
}

async function goToOpenDota(matchId: number, action: CacheAction): Promise<CacheOutcome> {
  try {
    if (action === "pedir_analise") {
      await openDotaFetch(`/request/${matchId}`, { method: "POST", timeoutMs: FETCH_TIMEOUT_MS });
      return { kind: "pedido_aceito" };
    }
    const res = await openDotaFetch(`/matches/${matchId}`, { timeoutMs: FETCH_TIMEOUT_MS });
    const match = completeMatch(await res.json(), matchId);
    return match ? { kind: "partida", data: match } : { kind: "ainda_nao" };
  } catch (err) {
    if (isOpenDotaPending(err)) return { kind: "ainda_nao" };
    return { kind: "falhou", error: err instanceof Error ? err.message : String(err) };
  }
}

/** Uma rodada: no máximo IDAS_POR_RODADA idas ao OpenDota, cada uma gravada só nas colunas que mudam. */
export async function refreshPartyMatchCache(now = new Date()): Promise<PartyCacheRound> {
  const ids = await registeredMatchIds();
  const states = await readStates(ids);
  const plan = planRound(ids, states, now.getTime());
  const done = await Promise.all(plan.map(async (p) => ({ ...p, outcome: await goToOpenDota(p.matchId, p.action) })));
  const supabase = createServiceClient();
  const writes = await Promise.all(
    done.map((d) =>
      supabase
        .from("party_match_raw")
        .upsert(rowPatch(d.matchId, states.get(d.matchId), d.outcome, now.toISOString()), { onConflict: "dota_match_id" })
    )
  );
  const failedWrite = writes.find((w) => w.error)?.error;
  if (failedWrite) throw new Error(`gravar o cache das partidas falhou: ${failedWrite.message}`);
  for (const d of done) {
    if (d.outcome.kind === "falhou") console.error("[placar-party]", d.matchId, d.action, d.outcome.error);
  }
  const outcomes = done.map((d) => d.outcome);
  return {
    idas: done.length,
    guardadas: outcomes.filter((o) => o.kind === "partida").length,
    analisadas: outcomes.filter((o) => o.kind === "partida" && isParsedMatch(o.data)).length,
    pedidos: outcomes.filter((o) => o.kind === "pedido_aceito").length,
    falhas: outcomes.filter((o) => o.kind === "falhou").length,
  };
}
