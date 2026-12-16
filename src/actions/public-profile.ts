"use server";

// Dados PÚBLICOS de perfil pro <UserHoverCard>. Vem do RPC get_public_mini_profile
// (migration 064, SECURITY DEFINER) — só o subconjunto público + status de amizade.

import { createClient } from "@/lib/supabase/server";
import { getHeroBySlug } from "@/lib/queries/heroes";
import { getMiniProfileCosmetics, type MiniProfileCosmetics } from "@/lib/queries/cosmetics";
import { xpProgress } from "@/lib/levels";
import type { SocialLinks } from "@/components/profile/social-icons-row";

export type FriendStatus = "none" | "pending" | "friends" | "blocked" | "self";

/** Herói de assinatura JÁ resolvido no servidor (nome + retrato).
 *  Evita importar o catálogo dota-heroes.json (75KB) no bundle client do
 *  UserHoverCard — que é montado em praticamente toda rota autenticada. */
export interface PublicHeroRef {
  /** Id do herói na Valve: a dica de mouse do retrato. */
  id: number;
  slug: string;
  namePt: string;
  portraitUrl: string;
}

export interface PublicMiniProfile {
  userId: string;
  name: string;
  avatar: string | null;
  steamId64: string | null;
  level: number;
  mmr: number | null;
  /** Rank Valve real (career.rankTier — STRATZ/OpenDota). Medalha SKILL canônica. */
  rankTier: number | null;
  leaderboardRank: number | null;
  /** Vitórias/derrotas de carreira (cache STRATZ) — pro winrate do card. */
  careerWins: number | null;
  careerLosses: number | null;
  /** Recado do perfil (status_message) e presença (último visto). */
  statusMessage: string | null;
  lastSeenAt: string | null;
  favoriteHeroes: PublicHeroRef[];
  friendStatus: FriendStatus;
  /** MVPs + partidas na temporada ativa (destaque do hover). */
  seasonMvps: number;
  seasonMatches: number;
  /** Posição predominante 1-5 (moda do rank de net worth). null = sem partidas. */
  predominantPos: number | null;
  /** Redes sociais vinculadas (ícones no hover). */
  socialLinks: SocialLinks;
  /** Colocação na season ativa (rank por MMR) — pra medalha idêntica ao /ranking. */
  seasonPosition: number | null;
  /** Progresso 0..1 do nível atual (pro anel de XP preencher no hover). */
  xpPct: number;
  cosmetics: MiniProfileCosmetics;
}

const STATUSES: FriendStatus[] = ["none", "pending", "friends", "blocked", "self"];

export async function getPublicMiniProfile(
  userId: string
): Promise<PublicMiniProfile | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_mini_profile", {
    p_user_id: userId,
  });
  const r = (data ?? [])[0];
  if (!r) return null;

  const friendStatus = (
    STATUSES.includes(r.friend_status as FriendStatus) ? r.friend_status : "none"
  ) as FriendStatus;

  return {
    userId: r.user_id,
    cosmetics: await getMiniProfileCosmetics(supabase, r.user_id),
    name: r.name,
    avatar: r.avatar,
    steamId64: r.steam_id_64,
    level: r.level,
    mmr: r.mmr,
    rankTier: r.rank_tier,
    leaderboardRank: r.leaderboard_rank,
    careerWins: r.career_wins,
    careerLosses: r.career_losses,
    statusMessage: r.status_message,
    lastSeenAt: r.last_seen_at,
    favoriteHeroes: (Array.isArray(r.favorite_heroes) ? (r.favorite_heroes as string[]) : [])
      .map((slug) => getHeroBySlug(slug))
      .filter((h): h is NonNullable<typeof h> => h !== null)
      .slice(0, 3)
      .map((h) => ({ id: h.id, slug: h.slug, namePt: h.name_pt, portraitUrl: h.portrait_url })),
    friendStatus,
    // Campos novos (migration 129) — tipos gerados podem estar defasados → cast.
    seasonMvps: (r as { season_mvps?: number }).season_mvps ?? 0,
    seasonMatches: (r as { season_matches?: number }).season_matches ?? 0,
    predominantPos: (r as { predominant_pos?: number | null }).predominant_pos ?? null,
    socialLinks: ((r as { social_links?: SocialLinks }).social_links ?? {}) as SocialLinks,
    seasonPosition: (r as { season_position?: number | null }).season_position ?? null,
    xpPct: xpProgress(Number((r as { total_xp?: number | null }).total_xp ?? 0)).pct,
  };
}
