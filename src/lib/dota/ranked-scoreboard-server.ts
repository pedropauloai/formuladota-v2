// Leitura do placar de uma ranked importada em Minhas partidas (ranked_partidas e o JSON no bucket ranked-partidas)
// para a página /partida/historico/[id]: o mesmo placar da partida com a galera, montado do JSON da OpenDota. A visita
// nunca chama a OpenDota. Público como os outros placares (é a resposta pública da OpenDota), atrás da chave
// minhas_partidas: desligada, a ranked importada responde 404.

import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { lerPartida } from "@/lib/analise/arquivo-server";
import { completeMatch } from "./party-match-cache";
import { scoreboardFor, type PartyScoreboardResult } from "./party-scoreboard-server";

export const loadRankedScoreboard = cache(async (id: string): Promise<PartyScoreboardResult | null> => {
  if (!/^\d{6,15}$/.test(id) || !(await minhasPartidasOn())) return null;
  const dotaMatchId = Number(id);
  const { data: row } = await createServiceClient().from("ranked_partidas").select("storage_path").eq("dota_match_id", dotaMatchId).maybeSingle();
  if (!row) return null;
  const match = row.storage_path ? completeMatch(await lerPartida(row.storage_path), dotaMatchId) : null;
  if (!match) return { kind: "aguardando", dotaMatchId: id };
  return { kind: "placar", scoreboard: await scoreboardFor(match, await createClient()) };
});
