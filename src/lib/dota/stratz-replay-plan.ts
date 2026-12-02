// Quando o cron do site busca a reprodução de cada partida com a galera no STRATZ (party_match_stratz,
// migration 217): no máximo uma ida por rodada, 1 hora depois do fim da partida, de novo com espera
// crescente quando ela vem vazia ou falha, e a desistência gravada com o motivo. Regra pura: o cron decide
// com isto e o teste confere sem rede.

import type { PlayerPositions } from "./stratz-replay";

const MINUTO_MS = 60_000;
const DIA_MS = 24 * 60 * MINUTO_MS;

/** O STRATZ analisa a partida em até 1 hora depois do fim. */
export const ESPERA_DEPOIS_DO_FIM_MS = 60 * MINUTO_MS;
/** Espera depois da primeira ida sem a reprodução; dobra a cada ida (30 min, 1 h, 2 h, 4 h) até o teto. */
export const ESPERA_INICIAL_MS = 30 * MINUTO_MS;
export const ESPERA_MAXIMA_MS = 6 * 60 * MINUTO_MS;
/** Uns 9 dias tentando: cobre o STRATZ fora do ar e a fila de análise depois de um patch grande. */
export const MAX_TENTATIVAS = 40;
/** O STRATZ apaga a reprodução entre 30 e 35 dias depois da partida: depois disso nem chama. */
export const JANELA_STRATZ_MS = 35 * DIA_MS;
/** Até onde o cron olha as partidas registradas: além da janela, para registrar quem ficou de fora. */
export const LEITURA_MS = 45 * DIA_MS;
/** O motivo cabe na coluna last_error. */
const MOTIVO_MAX = 300;

/** Partida registrada no painel da fila; o fim vem de party_participacoes.played_at. */
export interface RegisteredMatch {
  matchId: number;
  endedAtMs: number;
}

/** A linha de party_match_stratz como o cron lê. */
export interface ReplayStateRow {
  dota_match_id: number;
  attempts: number;
  checked_at: string | null;
  fetched_at: string | null;
  gave_up_at: string | null;
  last_error?: string | null;
}

export interface ReplayState {
  matchId: number;
  attempts: number;
  checkedAt: string | null;
  stored: boolean;
  gaveUp: boolean;
  /** O motivo da ida anterior: um 403 depois de outro 403 já não é recusa de passagem. */
  lastError: string | null;
}

export type ReplayStep = { kind: "buscar" } | { kind: "desistir"; reason: string };

/** O arquivo que acabou de ir para o bucket e o resumo dele. */
export interface StoredReplay {
  path: string;
  gzipBytes: number;
  jsonBytes: number;
  durationSeconds: number;
  players: PlayerPositions[];
  positionsTotal: number;
  warning: string | null;
}

export type ReplayOutcome =
  | { kind: "guardada"; file: StoredReplay }
  | { kind: "vazia"; reason: string }
  | { kind: "falhou"; error: string; status?: number };

/** As colunas que mudam depois da rodada (o upsert não toca nas outras). */
export interface PartyMatchStratzPatch {
  dota_match_id: number;
  attempts?: number;
  checked_at?: string;
  last_error?: string | null;
  fetched_at?: string;
  storage_path?: string;
  gzip_bytes?: number;
  json_bytes?: number;
  duration_seconds?: number;
  positions?: PlayerPositions[];
  positions_total?: number;
  gave_up_at?: string;
}

export interface RoundPlan {
  fetch: RegisteredMatch | null;
  giveUp: { matchId: number; reason: string }[];
}

/** O resultado da rodada na resposta do cron. */
export interface StratzRound {
  partida: number | null;
  idas: number;
  guardadas: number;
  vazias: number;
  falhas: number;
  /** 403 de passagem (a ida anterior não foi 403): grava o motivo e tenta de novo, sem virar falha da tarefa. */
  recusas: number;
  desistencias: number;
  /** Havia partida na vez, mas o servidor está sem a STRATZ_API_KEY. */
  semChave: boolean;
  motivo: string | null;
}

const clip = (text: string): string => (text.length > MOTIVO_MAX ? `${text.slice(0, MOTIVO_MAX - 1)}…` : text);

export function stateFromRow(row: ReplayStateRow): ReplayState {
  return {
    matchId: Number(row.dota_match_id),
    attempts: row.attempts,
    checkedAt: row.checked_at,
    stored: row.fetched_at !== null,
    gaveUp: row.gave_up_at !== null,
    lastError: row.last_error ?? null,
  };
}

/** Uma entrada por partida, com o fim mais cedo registrado (a hora do registro nunca vem antes do fim). */
export function registeredFromRows(rows: readonly { dota_match_id: number | null; played_at: string }[]): RegisteredMatch[] {
  const ended = new Map<number, number>();
  for (const row of rows) {
    const matchId = Number(row.dota_match_id);
    const at = Date.parse(row.played_at);
    if (!Number.isSafeInteger(matchId) || matchId <= 0 || Number.isNaN(at)) continue;
    ended.set(matchId, Math.min(at, ended.get(matchId) ?? at));
  }
  return [...ended].map(([matchId, endedAtMs]) => ({ matchId, endedAtMs }));
}

/** A espera depois de tantas idas sem a reprodução. */
export function waitAfter(attempts: number): number {
  if (attempts <= 0) return 0;
  return Math.min(ESPERA_INICIAL_MS * 2 ** (attempts - 1), ESPERA_MAXIMA_MS);
}

/** O que fazer com a partida agora, ou null quando não é hora (ou ela já está resolvida). */
export function nextStep(match: RegisteredMatch, state: ReplayState | undefined, nowMs: number): ReplayStep | null {
  if (state?.stored || state?.gaveUp) return null;
  const age = nowMs - match.endedAtMs;
  if (age < ESPERA_DEPOIS_DO_FIM_MS) return null;
  if (age > JANELA_STRATZ_MS) return { kind: "desistir", reason: "a partida passou de 35 dias, e o STRATZ já apagou a reprodução" };
  if (!state || state.checkedAt === null) return { kind: "buscar" };
  if (state.attempts >= MAX_TENTATIVAS) return { kind: "desistir", reason: `${state.attempts} tentativas sem a reprodução` };
  return nowMs - Date.parse(state.checkedAt) >= waitAfter(state.attempts) ? { kind: "buscar" } : null;
}

/** A rodada: no máximo uma ida, para a partida que o STRATZ apaga primeiro, e as desistências da vez. */
export function planRound(matches: readonly RegisteredMatch[], states: ReadonlyMap<number, ReplayState>, nowMs: number): RoundPlan {
  const plan: RoundPlan = { fetch: null, giveUp: [] };
  for (const match of [...matches].sort((a, b) => a.endedAtMs - b.endedAtMs)) {
    const step = nextStep(match, states.get(match.matchId), nowMs);
    if (step?.kind === "desistir") plan.giveUp.push({ matchId: match.matchId, reason: step.reason });
    if (step?.kind === "buscar" && plan.fetch === null) plan.fetch = match;
  }
  return plan;
}

/** O que gravar depois da ida ao STRATZ; na última tentativa sem a reprodução, a desistência vai junto. */
export function rowPatch(matchId: number, state: ReplayState | undefined, outcome: ReplayOutcome, nowIso: string): PartyMatchStratzPatch {
  const attempts = (state?.attempts ?? 0) + 1;
  const base: PartyMatchStratzPatch = { dota_match_id: matchId, attempts, checked_at: nowIso };
  if (outcome.kind === "guardada") {
    const f = outcome.file;
    return {
      ...base,
      last_error: f.warning === null ? null : clip(f.warning),
      fetched_at: nowIso,
      storage_path: f.path,
      gzip_bytes: f.gzipBytes,
      json_bytes: f.jsonBytes,
      duration_seconds: f.durationSeconds,
      positions: f.players,
      positions_total: f.positionsTotal,
    };
  }
  const reason = outcome.kind === "vazia" ? outcome.reason : outcome.error;
  if (attempts < MAX_TENTATIVAS) return { ...base, last_error: clip(reason) };
  return { ...base, last_error: clip(`desistiu depois de ${attempts} tentativas: ${reason}`), gave_up_at: nowIso };
}

export function giveUpPatch(matchId: number, reason: string, nowIso: string): PartyMatchStratzPatch {
  return { dota_match_id: matchId, last_error: clip(reason), gave_up_at: nowIso };
}

export function roundSummary(
  plan: RoundPlan,
  outcome: ReplayOutcome | null,
  patches: readonly PartyMatchStratzPatch[],
  hasKey: boolean,
  previous?: ReplayState
): StratzRound {
  const passingRefusal = outcome?.kind === "falhou" && outcome.status === 403 && !(previous?.lastError ?? "").includes("respondeu 403");
  return {
    partida: outcome ? (plan.fetch?.matchId ?? null) : null,
    idas: outcome ? 1 : 0,
    guardadas: outcome?.kind === "guardada" ? 1 : 0,
    vazias: outcome?.kind === "vazia" ? 1 : 0,
    falhas: outcome?.kind === "falhou" && !passingRefusal ? 1 : 0,
    recusas: passingRefusal ? 1 : 0,
    desistencias: patches.filter((p) => p.gave_up_at !== undefined).length,
    semChave: plan.fetch !== null && !hasKey,
    motivo: outcome?.kind === "vazia" ? outcome.reason : outcome?.kind === "falhou" ? outcome.error : null,
  };
}

/** A rodada conta como falha da tarefa (e vira aviso no Discord depois de 15 min) sem a chave ou com o STRATZ fora. */
export function roundFailure(round: StratzRound): string | null {
  if (round.semChave) return "falta a STRATZ_API_KEY no servidor: a reprodução das partidas não está sendo guardada";
  return round.falhas > 0 ? `partida ${round.partida}: ${round.motivo}` : null;
}
