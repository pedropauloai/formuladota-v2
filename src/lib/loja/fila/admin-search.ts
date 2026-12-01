// Busca de jogador para a cortesia e o Pix fora da loja do painel da fila: pelo nome do Discord, pelo
// apelido, pelo nome da Steam ou pelo ID do Dota. A cortesia só acha quem tem Steam vinculada, porque o
// convite sai pelo ID do Dota; o Pix fora da loja acha também quem não vinculou (o dinheiro já chegou).
// Service role; quem chama (a ação do painel) confere antes se é admin.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap } from "@/lib/queries/identities";
import { steam64To32 } from "@/lib/dota/opendota";

export interface PlayerHit {
  userId: string;
  name: string;
  avatarUrl: string | null;
  steamPersona: string | null;
  /** null para quem não vinculou a Steam (só a busca do Pix fora da loja volta essa pessoa). */
  dotaId: string | null;
}

const STEAM64_BASE = BigInt("76561197960265728");
const LIMIT = 8;

/** Texto livre vira um padrão seguro para o filtro do PostgREST (sem vírgula, parêntese nem curinga). */
function cleanQuery(q: string): string {
  return q.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40);
}

async function candidateIds(q: string): Promise<string[]> {
  const supabase = createServiceClient();
  const like = `%${q}%`;
  const byDotaId = /^\d{3,12}$/.test(q) ? (STEAM64_BASE + BigInt(q)).toString() : null;
  const [names, steam] = await Promise.all([
    supabase.from("public_player_identities").select("id").or(`username.ilike.${like},handle.ilike.${like}`).limit(LIMIT),
    supabase
      .from("steam_links")
      .select("user_id")
      .or(byDotaId ? `persona.ilike.${like},steam_id_64.eq.${byDotaId}` : `persona.ilike.${like}`)
      .limit(LIMIT),
  ]);
  const failed = names.error ?? steam.error;
  if (failed) throw new Error(`buscar jogador falhou: ${failed.message}`);
  const ids = [...(steam.data ?? []).map((s) => s.user_id), ...(names.data ?? []).map((n) => n.id)];
  return [...new Set(ids.filter((id): id is string => !!id))];
}

export async function searchPlayers(raw: string, { withoutSteam = false }: { withoutSteam?: boolean } = {}): Promise<PlayerHit[]> {
  const q = cleanQuery(raw);
  if (q.length < 2) return [];
  const ids = await candidateIds(q);
  if (ids.length === 0) return [];
  const { data: links, error } = await createServiceClient().from("steam_links").select("user_id, steam_id_64, persona").in("user_id", ids);
  if (error) throw new Error(`ler a Steam dos jogadores falhou: ${error.message}`);
  const steam = new Map((links ?? []).filter((l) => /^\d{17}$/.test(l.steam_id_64)).map((l) => [l.user_id, l]));
  const found = (withoutSteam ? ids : ids.filter((id) => steam.has(id))).slice(0, LIMIT);
  const identities = await getIdentityMap(await createClient(), found);
  return found.map((userId) => {
    const link = steam.get(userId);
    return {
      userId,
      name: identities.get(userId)?.name ?? link?.persona ?? "Jogador",
      avatarUrl: identities.get(userId)?.avatarUrl ?? null,
      steamPersona: link?.persona ?? null,
      dotaId: link ? String(steam64To32(link.steam_id_64)) : null,
    };
  });
}
