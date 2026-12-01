// Um caminho só até a reprodução no STRATZ (GraphQL). A chave vai só no cabeçalho e nunca numa mensagem
// de erro; a chamada tem limite de tempo para caber na rodada do cron, que tem uns 30 s no total.

import { STRATZ_REPLAY_QUERY } from "./stratz-replay";

export const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
/** A consulta leva de 7 a 17 s; o que sobra dos 30 s da rodada fica para o gzip, o arquivo e o banco. */
export const STRATZ_TIMEOUT_MS = 20_000;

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

/** O JSON do GraphQL com a reprodução da partida. Resposta fora de 2xx, rede ou tempo esgotado lançam StratzError. */
export async function fetchStratzReplay(apiKey: string, matchId: number, timeoutMs = STRATZ_TIMEOUT_MS): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(STRATZ_GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Sem este User-Agent o STRATZ responde 403.
        "User-Agent": "STRATZ_API",
      },
      body: JSON.stringify({ query: STRATZ_REPLAY_QUERY, variables: { id: matchId } }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw unreachable(err, timeoutMs);
  }
  if (!res.ok) throw new StratzError(`STRATZ respondeu ${res.status}`, res.status);
  try {
    return await res.json();
  } catch (err) {
    throw err instanceof SyntaxError ? new StratzError("STRATZ respondeu algo que não é JSON") : unreachable(err, timeoutMs);
  }
}
