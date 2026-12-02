// O JSON de cada ranked importada no bucket privado ranked-partidas, em gzip (CompressionStream existe no Worker da
// Cloudflare e no Node). Só o servidor lê e grava (service role); a página nunca chama a OpenDota na visita.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { gunzip, gzip } from "@/lib/dota/stratz-replay-file";
import { RANKED_BUCKET, rankedPath } from "./config";

type Raw = Record<string, unknown>;

/** Guarda a resposta inteira da OpenDota e devolve o caminho e o tamanho em gzip. */
export async function guardarPartida(dotaMatchId: number, match: Raw): Promise<{ path: string; gzipBytes: number }> {
  const path = rankedPath(dotaMatchId);
  const bytes = await gzip(new TextEncoder().encode(JSON.stringify(match)));
  const { error } = await createServiceClient().storage.from(RANKED_BUCKET).upload(path, bytes, { contentType: "application/gzip", upsert: true });
  if (error) throw new Error(`guardar a partida ${dotaMatchId} falhou: ${error.message}`);
  return { path, gzipBytes: bytes.byteLength };
}

/** A partida guardada; null quando o arquivo não existe ou não é um objeto. */
export async function lerPartida(path: string): Promise<Raw | null> {
  const { data, error } = await createServiceClient().storage.from(RANKED_BUCKET).download(path);
  if (error || !data) return null;
  const parsed: unknown = JSON.parse(new TextDecoder().decode(await gunzip(new Uint8Array(await data.arrayBuffer()))));
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Raw) : null;
}

export async function apagarArquivos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await createServiceClient().storage.from(RANKED_BUCKET).remove(paths);
  if (error) throw new Error(`apagar arquivos de ranked falhou: ${error.message}`);
}
