// Um caminho só até o STRATZ (GraphQL): a reprodução das partidas e as consultas da ficha do herói no /meta.
// A chave vai só no cabeçalho e nunca numa mensagem de erro; a chamada tem limite de tempo para caber na
// rodada do cron, que tem uns 30 s no total.

import { STRATZ_REPLAY_QUERY } from "./stratz-replay";

export const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
/** A consulta leva de 7 a 17 s; o que sobra dos 30 s da rodada fica para o gzip, o arquivo e o banco. */
export const STRATZ_TIMEOUT_MS = 20_000;
/** Espera antes da segunda tentativa quando o STRATZ recusa (403): a recusa vem às vezes da rede da Cloudflare. */
export const STRATZ_RETRY_MS = 1_500;
/** Só tenta de novo na hora se a recusa veio rápido: a rodada do cron tem uns 30 s. */
const RETRY_ATE_MS = 5_000;
/** O começo do corpo da resposta recusada, para o motivo gravado dizer quem recusou. */
const CORPO_MAX = 100;

export class StratzError extends Error {
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "StratzError";
    this.status = status;
  }
}

function unreachable(err: unknown, timeoutMs: number): StratzError {
  if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
    return new StratzError(`STRATZ sem resposta em ${timeoutMs / 1000} s`);
  }
  return new StratzError(`STRATZ fora do alcance: ${err instanceof Error ? err.message : String(err)}`);
}

async function post(apiKey: string, payload: Record<string, unknown>, timeoutMs: number): Promise<Response> {
  try {
    return await fetch(STRATZ_GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Sem este User-Agent o STRATZ responde 403.
        "User-Agent": "STRATZ_API",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw unreachable(err, timeoutMs);
  }
}

/** "STRATZ respondeu 403 (cf-mitigated: challenge): <começo do corpo>": diz se foi o STRATZ ou a rede dele. */
async function refusal(res: Response): Promise<StratzError> {
  const mitigated = res.headers.get("cf-mitigated");
  const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").trim().slice(0, CORPO_MAX);
  return new StratzError(`STRATZ respondeu ${res.status}${mitigated ? ` (cf-mitigated: ${mitigated})` : ""}${body ? `: ${body}` : ""}`, res.status);
}

/** Resposta 2xx do STRATZ (com uma nova tentativa na hora quando o 403 vem rápido); senão, StratzError. */
async function okResponse(apiKey: string, payload: Record<string, unknown>, timeoutMs: number, retryMs: number): Promise<Response> {
  const start = Date.now();
  let res = await post(apiKey, payload, timeoutMs);
  if (res.status === 403 && Date.now() - start < RETRY_ATE_MS) {
    const failure = await refusal(res);
    // Uma restrição de conta não desaparece repetindo a mesma chamada.
    if (/you can only use one steam account/i.test(failure.message)) throw failure;
    await new Promise((resolve) => setTimeout(resolve, retryMs));
    res = await post(apiKey, payload, timeoutMs);
  }
  if (!res.ok) throw await refusal(res);
  return res;
}

async function jsonOf(res: Response, timeoutMs: number): Promise<unknown> {
  try {
    return await res.json();
  } catch (err) {
    throw err instanceof SyntaxError ? new StratzError("STRATZ respondeu algo que não é JSON") : unreachable(err, timeoutMs);
  }
}

/** O JSON do GraphQL com a reprodução da partida. Resposta fora de 2xx, rede ou tempo esgotado lançam StratzError. */
export async function fetchStratzReplay(
  apiKey: string,
  matchId: number,
  timeoutMs = STRATZ_TIMEOUT_MS,
  retryMs = STRATZ_RETRY_MS
): Promise<unknown> {
  const res = await okResponse(apiKey, { query: STRATZ_REPLAY_QUERY, variables: { id: matchId } }, timeoutMs, retryMs);
  return jsonOf(res, timeoutMs);
}

export interface StratzQueryResult {
  body: unknown;
  /** O que sobra da cota do dia (x-ratelimit-remaining-day), para o cron frear antes de acabar. */
  remainingDay: number | null;
}

/** Uma consulta qualquer. Além das falhas da reprodução, erro do GraphQL sem nenhum dado lança StratzError. */
export async function fetchStratzQuery(
  apiKey: string,
  query: string,
  timeoutMs = STRATZ_TIMEOUT_MS,
  retryMs = STRATZ_RETRY_MS
): Promise<StratzQueryResult> {
  const res = await okResponse(apiKey, { query }, timeoutMs, retryMs);
  const remaining = Number(res.headers.get("x-ratelimit-remaining-day") ?? Number.NaN);
  const body = await jsonOf(res, timeoutMs);
  const { data, errors } = (body ?? {}) as { data?: unknown; errors?: Array<{ message?: string }> };
  if (!data && errors?.length) throw new StratzError(`STRATZ GraphQL: ${errors[0]?.message ?? "erro"}`.slice(0, 200));
  return { body, remainingDay: Number.isFinite(remaining) ? remaining : null };
}
