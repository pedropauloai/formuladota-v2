// O arquivo da reprodução no bucket privado stratz-reproducao: a resposta do STRATZ com a versão da consulta
// e a hora da busca, em gzip. CompressionStream existe no Worker da Cloudflare e no Node, sem pacote extra.

import { REPLAY_QUERY_VERSION } from "./stratz-replay";

export const REPLAY_BUCKET = "stratz-reproducao";
export const REPLAY_CONTENT_TYPE = "application/gzip";

/** O caminho no bucket; a migration 217 só aceita este caminho para a partida. */
export function replayPath(matchId: number): string {
  return `${matchId}.json.gz`;
}

/** O que vai dentro do arquivo: quem lê depois sabe com que consulta e quando ele foi buscado. */
export interface ReplayFile {
  queryVersion: number;
  fetchedAt: string;
  match: Record<string, unknown>;
}

export function replayFileBytes(match: Record<string, unknown>, fetchedAtIso: string): Uint8Array<ArrayBuffer> {
  const file: ReplayFile = { queryVersion: REPLAY_QUERY_VERSION, fetchedAt: fetchedAtIso, match };
  return new TextEncoder().encode(JSON.stringify(file));
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function gzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return pipe(bytes, new CompressionStream("gzip"));
}

export function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return pipe(bytes, new DecompressionStream("gzip"));
}

/** Lê de volta um arquivo guardado; null quando o conteúdo não tem a forma de uma reprodução. */
export async function readReplayFile(gzipped: Uint8Array<ArrayBuffer>): Promise<ReplayFile | null> {
  const parsed: unknown = JSON.parse(new TextDecoder().decode(await gunzip(gzipped)));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const file = parsed as Record<string, unknown>;
  const match = file.match;
  if (typeof file.queryVersion !== "number" || typeof file.fetchedAt !== "string") return null;
  if (!match || typeof match !== "object" || Array.isArray(match)) return null;
  return { queryVersion: file.queryVersion, fetchedAt: file.fetchedAt, match: match as Record<string, unknown> };
}
