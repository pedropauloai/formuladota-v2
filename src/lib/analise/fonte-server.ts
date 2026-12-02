// A partida de uma pessoa no formato da OpenDota, para o relatório: a ranked importada (o JSON do bucket, só de quem tem
// o vínculo) ou a partida de um lobby do site (as linhas de match_players, só de quem jogou). Service role, sempre
// depois de conferir que a pessoa é dona: as tabelas de partida do site não abrem para todos.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { completeMatch } from "@/lib/dota/party-match-cache";
import { getAssignedPositionsByDotaMatchId } from "@/lib/queries/assigned-roles";
import { lerPartida } from "./arquivo-server";
import { partidaDaLiga, type LinhaDaLiga } from "./liga";
import { indiceDaConta, indiceDoSlot } from "./resumo";

type Raw = Record<string, unknown>;

export interface FonteDaPartida {
  fonte: "ranked" | "liga";
  match: Raw;
  index: number;
  posicaoAtribuida: number | null;
}

async function rankedDoDono(userId: string, dotaMatchId: number): Promise<FonteDaPartida | null> {
  const supabase = createServiceClient();
  const { data: minha } = await supabase.from("minhas_partidas").select("account_id, player_slot").eq("user_id", userId).eq("dota_match_id", dotaMatchId).maybeSingle();
  if (!minha) return null;
  const { data: row } = await supabase.from("ranked_partidas").select("storage_path").eq("dota_match_id", dotaMatchId).maybeSingle();
  if (!row?.storage_path) return null;
  const match = completeMatch(await lerPartida(row.storage_path), dotaMatchId);
  if (!match) return null;
  const index = indiceDaConta(match, Number(minha.account_id)) ?? indiceDoSlot(match, minha.player_slot);
  return index === null ? null : { fonte: "ranked", match, index, posicaoAtribuida: null };
}

/** A partida do lobby do site montada das linhas (o UUID interno sai de match_details, que tem o ID da Valve). */
export async function partidaDaLigaPorId(dotaMatchId: number): Promise<{ match: Raw; linhas: LinhaDaLiga[] } | null> {
  const supabase = createServiceClient();
  const { data: detalhes } = await supabase
    .from("match_details")
    .select("match_id, teamfights, objectives, picks_bans")
    .eq("dota_match_id", String(dotaMatchId))
    .maybeSingle();
  if (!detalhes?.match_id) return null;
  const { data: linhas } = await supabase.from("match_players").select("user_id, player_slot, raw_opendota").eq("match_id", detalhes.match_id);
  const lidas = (linhas ?? []) as LinhaDaLiga[];
  const match = partidaDaLiga(dotaMatchId, lidas, detalhes);
  return match ? { match, linhas: lidas } : null;
}

async function ligaDoDono(userId: string, dotaMatchId: number): Promise<FonteDaPartida | null> {
  const liga = await partidaDaLigaPorId(dotaMatchId);
  const minha = liga?.linhas.find((l) => l.user_id === userId);
  if (!liga || !minha) return null;
  const index = indiceDoSlot(liga.match, minha.player_slot);
  if (index === null) return null;
  const atribuidas = await getAssignedPositionsByDotaMatchId(createServiceClient(), String(dotaMatchId));
  return { fonte: "liga", match: liga.match, index, posicaoAtribuida: atribuidas.get(userId) ?? null };
}

/** A partida da pessoa; null quando ela não é dona (nem a ranked importada nem o lobby são dela) ou falta o JSON. */
export async function partidaDoDono(userId: string, dotaMatchId: number): Promise<FonteDaPartida | null> {
  return (await rankedDoDono(userId, dotaMatchId)) ?? (await ligaDoDono(userId, dotaMatchId));
}
