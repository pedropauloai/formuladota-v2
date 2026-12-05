// A reprodução compacta de uma partida com a galera para a aba Gráficos: lê o arquivo do STRATZ no bucket privado
// (só a service role lê) e devolve só o que o navegador desenha (posições, mortes, níveis e chance de vitória).
// O endereço leva a hora da busca: o arquivo não muda, e uma busca nova muda o endereço.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import type { Database } from "@/types/database";
import { replayStudyPara } from "@/lib/analise/study-server";
import { REPLAY_BUCKET, readReplayFile } from "./stratz-replay-file";
import { REPLAY_VIEW_VERSION, compactReplay, type ReplayView } from "./timeline/replay";

export type ReplayViewResult = { kind: "reproducao"; view: ReplayView; current: boolean } | { kind: "ausente" };

/** A marca da busca no endereço: a hora em que o arquivo foi guardado, em base 36. */
export function replayStamp(fetchedAt: string): string {
  return Date.parse(fetchedAt).toString(36);
}

/** O endereço que a aba Gráficos busca; null sem o arquivo guardado. */
export function replayUrl(dotaMatchId: string, fetchedAt: string | null): string | null {
  if (!fetchedAt || Number.isNaN(Date.parse(fetchedAt))) return null;
  return `/partida/historico/${dotaMatchId}/reproducao?v=${REPLAY_VIEW_VERSION}&f=${replayStamp(fetchedAt)}`;
}

/**
 * A reprodução compacta; "ausente" sem arquivo guardado. `current` diz se o arquivo lido é o da linha (e o da marca
 * pedida): o download do Storage passa por um cache de até 1 hora e pode devolver o de antes de uma busca nova.
 */
export async function loadReplayView(matchId: number, stamp: string | null): Promise<ReplayViewResult> {
  const supabase = createServiceClient();
  const { data: partyRow, error } = await supabase
    .from("party_match_stratz")
    .select("storage_path, fetched_at")
    .eq("dota_match_id", matchId)
    .maybeSingle();
  if (error) throw new Error(`ler o estado da reprodução falhou: ${error.message}`);
  let row = partyRow;
  if (!row?.storage_path || !row.fetched_at) {
    // Partida Study: o replay está em study_replays, não na party.
    const study = await replayStudyPara(matchId);
    if (study) row = { storage_path: study.storagePath, fetched_at: study.fetchedAt };
  }
  if (!row?.storage_path || !row.fetched_at) return { kind: "ausente" };
  const { data, error: downloadError } = await supabase.storage.from(REPLAY_BUCKET).download(row.storage_path);
  if (downloadError || !data) throw new Error(`baixar a reprodução falhou: ${downloadError?.message ?? "sem conteúdo"}`);
  const file = await readReplayFile(new Uint8Array(await data.arrayBuffer()));
  if (!file) throw new Error("o arquivo guardado não tem a forma de uma reprodução");
  const current = Date.parse(file.fetchedAt) === Date.parse(row.fetched_at) && stamp === replayStamp(row.fetched_at);
  return { kind: "reproducao", view: compactReplay(file.match), current };
}

/** O endereço da reprodução para a página da partida (party_match_stratz tem leitura pública). */
export async function replayUrlFor(supabase: SupabaseClient<Database>, dotaMatchId: string): Promise<string | null> {
  const { data } = await supabase.from("party_match_stratz").select("fetched_at").eq("dota_match_id", Number(dotaMatchId)).maybeSingle();
  if (data?.fetched_at) return replayUrl(dotaMatchId, data.fetched_at);
  const study = await replayStudyPara(Number(dotaMatchId));
  return replayUrl(dotaMatchId, study?.fetchedAt ?? null);
}
