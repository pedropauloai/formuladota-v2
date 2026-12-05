// Tarefa do cron do site que guarda a reprodução das partidas com a galera antes que o STRATZ a apague:
// lê as partidas registradas no painel da fila, faz a ida da rodada que stratz-replay-plan.ts decide,
// guarda o JSON em gzip no bucket privado e grava o estado em party_match_stratz. Service role:
// party_participacoes só abre para o próprio jogador e o admin, e só o servidor grava. Falha do STRATZ ou
// do arquivo fica no resultado e na linha da partida (tenta de novo depois); falha do banco lança.

import "server-only";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";
import { STRATZ_TIMEOUT_MS, StratzError, fetchStratzReplay } from "./stratz-fetch";
import { checkReplay, type ReplayCheck } from "./stratz-replay";
import { REPLAY_BUCKET, REPLAY_CONTENT_TYPE, gzip, replayFileBytes, replayPath } from "./stratz-replay-file";
import {
  LEITURA_MS,
  giveUpPatch,
  planRound,
  registeredFromRows,
  roundSummary,
  rowPatch,
  stateFromRow,
  type PartyMatchStratzPatch,
  type RegisteredMatch,
  type ReplayOutcome,
  type ReplayState,
  type StratzRound,
} from "./stratz-replay-plan";

type Supabase = ReturnType<typeof createServiceClient>;
type CompleteReplay = Extract<ReplayCheck, { kind: "completa" }>;

// O PostgREST devolve no máximo 1000 linhas por leitura.
const PAGINA = 1000;
const MAX_PAGINAS = 10;

async function registeredMatches(supabase: Supabase, sinceIso: string): Promise<RegisteredMatch[]> {
  const rows: { dota_match_id: number | null; played_at: string }[] = [];
  for (let page = 0; page < MAX_PAGINAS; page++) {
    const { data, error } = await supabase
      .from("party_participacoes")
      .select("dota_match_id, played_at")
      .eq("is_test", false)
      .eq("kind", "jogou")
      .not("dota_match_id", "is", null)
      .gte("played_at", sinceIso)
      .order("played_at", { ascending: true })
      .order("id", { ascending: true })
      .range(page * PAGINA, (page + 1) * PAGINA - 1);
    if (error) throw new Error(`ler as partidas da party falhou: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGINA) break;
  }
  return registeredFromRows(rows);
}

/** O estado das partidas da janela: a linha nasce depois do fim da partida, então created_at basta. */
async function readStates(supabase: Supabase, sinceIso: string): Promise<Map<number, ReplayState>> {
  const { data, error } = await supabase
    .from("party_match_stratz")
    .select("dota_match_id, attempts, checked_at, fetched_at, gave_up_at, last_error")
    .gte("created_at", sinceIso);
  if (error) throw new Error(`ler o estado da reprodução falhou: ${error.message}`);
  return new Map((data ?? []).map((row) => [Number(row.dota_match_id), stateFromRow(row)]));
}

/** O arquivo vai antes da linha: a linha só diz "guardada" quando o arquivo já está no bucket. */
export async function storeReplay(supabase: Supabase, matchId: number, replay: CompleteReplay, nowIso: string): Promise<ReplayOutcome> {
  const json = replayFileBytes(replay.match, nowIso);
  const bytes = await gzip(json);
  const path = replayPath(matchId);
  const { error } = await supabase.storage
    .from(REPLAY_BUCKET)
    .upload(path, bytes, { contentType: REPLAY_CONTENT_TYPE, upsert: true });
  if (error) return { kind: "falhou", error: `guardar o arquivo falhou: ${error.message}` };
  const { durationSeconds, players, positionsTotal, warning } = replay;
  return {
    kind: "guardada",
    file: { path, gzipBytes: bytes.byteLength, jsonBytes: json.byteLength, durationSeconds, players, positionsTotal, warning },
  };
}

async function goToStratz(supabase: Supabase, apiKey: string, matchId: number, nowIso: string, timeoutMs: number): Promise<ReplayOutcome> {
  let body: unknown;
  try {
    body = await fetchStratzReplay(apiKey, matchId, timeoutMs);
  } catch (err) {
    return { kind: "falhou", error: err instanceof Error ? err.message : String(err), status: err instanceof StratzError ? err.status : undefined };
  }
  const replay = checkReplay(body, matchId);
  return replay.kind === "vazia" ? replay : storeReplay(supabase, matchId, replay, nowIso);
}

async function writePatches(supabase: Supabase, patches: readonly PartyMatchStratzPatch[]): Promise<void> {
  const writes = await Promise.all(
    patches.map((patch) => supabase.from("party_match_stratz").upsert(patch, { onConflict: "dota_match_id" }))
  );
  const failed = writes.find((w) => w.error)?.error;
  if (failed) throw new Error(`gravar o estado da reprodução falhou: ${failed.message}`);
}

/**
 * Uma rodada: no máximo uma ida ao STRATZ (a chamada leva de 7 a 17 s) e as desistências da vez. O limite
 * de tempo da chamada só passa de 20 s no roteiro de recuperação, que não tem o teto do cron.
 */
export async function refreshStratzReplays(now = new Date(), timeoutMs = STRATZ_TIMEOUT_MS): Promise<StratzRound> {
  const supabase = createServiceClient();
  const nowIso = now.toISOString();
  const sinceIso = new Date(now.getTime() - LEITURA_MS).toISOString();
  const [matches, states] = await Promise.all([registeredMatches(supabase, sinceIso), readStates(supabase, sinceIso)]);
  const plan = planRound(matches, states, now.getTime());
  const apiKey = serverEnv.STRATZ_API_KEY;
  const outcome = plan.fetch && apiKey ? await goToStratz(supabase, apiKey, plan.fetch.matchId, nowIso, timeoutMs) : null;
  const patches = plan.giveUp.map((g) => giveUpPatch(g.matchId, g.reason, nowIso));
  if (plan.fetch && outcome) patches.push(rowPatch(plan.fetch.matchId, states.get(plan.fetch.matchId), outcome, nowIso));
  await writePatches(supabase, patches);
  if (outcome?.kind === "falhou") console.error("[reproducao-stratz]", plan.fetch?.matchId, outcome.error);
  return roundSummary(plan, outcome, patches, Boolean(apiKey), plan.fetch ? states.get(plan.fetch.matchId) : undefined);
}

/**
 * Busca de novo uma partida já guardada com a consulta atual (quando a consulta ganha um campo) e troca o arquivo.
 * Só troca pela reprodução completa: se o STRATZ já apagou a partida, o arquivo antigo e a linha ficam como estão.
 */
export async function refetchStoredReplay(matchId: number, timeoutMs = STRATZ_TIMEOUT_MS, now = new Date()): Promise<ReplayOutcome> {
  const apiKey = serverEnv.STRATZ_API_KEY;
  if (!apiKey) return { kind: "falhou", error: "falta a STRATZ_API_KEY no servidor" };
  const supabase = createServiceClient();
  const nowIso = now.toISOString();
  const { data, error } = await supabase
    .from("party_match_stratz")
    .select("dota_match_id, attempts, checked_at, fetched_at, gave_up_at, last_error")
    .eq("dota_match_id", matchId)
    .maybeSingle();
  if (error) throw new Error(`ler o estado da reprodução falhou: ${error.message}`);
  const outcome = await goToStratz(supabase, apiKey, matchId, nowIso, timeoutMs);
  if (outcome.kind === "guardada") await writePatches(supabase, [rowPatch(matchId, data ? stateFromRow(data) : undefined, outcome, nowIso)]);
  return outcome;
}
