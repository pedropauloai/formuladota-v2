// Leitura de uma partida do site (lobby, com MMR) para o placar pós-jogo. match_players e match_details são
// públicas; a tabela matches (duração, placar oficial) só abre para quem a RLS deixa, então vale como reforço:
// sem ela, o resultado e o placar saem dos próprios jogadores (soma de abates = placar do Dota).

import "server-only";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getAssignedPositionsByDotaMatchId } from "@/lib/queries/assigned-roles";
import { getMatchBans, type MatchBan } from "@/lib/queries/match-bans";
import { xpProgress } from "@/lib/levels";
import { assembleMatch, type MatchPlayerRow, type Identity } from "@/lib/dota/assemble-match";
import { parseObjectives, parseTeamfights, parseDraft } from "@/lib/dota/match-objectives";
import { parsePlayerHeatmap, type PlayerHeatmap } from "@/lib/dota/match-heatmap";
import { getHeroById } from "@/lib/queries/heroes";
import { minimapSrc } from "@/lib/dota/match-vision";
import { replayUrlFor } from "@/lib/dota/stratz-replay-view-server";
import { buildTimeline, namesFromPlayers, sourceFromRows } from "@/lib/dota/timeline/build";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { MatchData } from "@/components/match/match-panels";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

const PLAYER_COLS =
  "user_id, team, player_slot, is_winner, hero_id, personaname, kills, deaths, assists, " +
  "last_hits, denies, gold_per_min, xp_per_min, net_worth, level, hero_damage, hero_healing, " +
  "tower_damage, items, mmr_change, raw_opendota";

interface MatchMeta {
  dota_match_id: string | null;
  duracao_min: number | null;
  radiant_win: boolean | null;
  radiant_score: number | null;
  dire_score: number | null;
  enriched_at: string | null;
}

interface MatchDetailsRow {
  teamfights?: unknown;
  objectives?: unknown;
  picks_bans?: unknown;
  mvp_user_id?: string | null;
}

export interface SiteMatch {
  data: MatchData;
  matchUuid: string;
  radiantScore: number;
  direScore: number;
  durationMin: number | null;
  /** Quando a partida foi registrada (enriched_at). */
  enrichedAt: string | null;
  /** ID da Valve, quando a tabela matches abre para quem olha. */
  dotaMatchId: string | null;
  bans: MatchBan[];
  /** Foto de quem tem conta, para o aviso de banidos. */
  avatars: Map<string, string | null>;
  viewerIsAdmin: boolean;
}

// Cast: match_details é de uma migration posterior aos tipos gerados (069).
function matchDetails(supabase: ServerClient, matchUuid: string): PromiseLike<{ data: MatchDetailsRow | null }> {
  const table = supabase.from("match_details" as never) as unknown as {
    select: (q: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: MatchDetailsRow | null }> } };
  };
  return table.select("teamfights, objectives, picks_bans, mvp_user_id").eq("match_id", matchUuid).maybeSingle();
}

async function fetchCore(supabase: ServerClient, matchUuid: string) {
  const [{ data: playersData }, { data: matchMeta }, { data: details }, viewer] = await Promise.all([
    supabase.from("match_players").select(PLAYER_COLS).eq("match_id", matchUuid).order("team", { ascending: true }).order("player_slot", { ascending: true }),
    supabase.from("matches").select("dota_match_id, duracao_min, radiant_win, radiant_score, dire_score, enriched_at").eq("id", matchUuid).maybeSingle(),
    matchDetails(supabase, matchUuid),
    getCurrentUser(),
  ]);
  return { rows: (playersData ?? []) as unknown as MatchPlayerRow[], meta: (matchMeta ?? null) as MatchMeta | null, details, viewer };
}

async function isAdmin(supabase: ServerClient, viewerId: string | null): Promise<boolean> {
  if (!viewerId) return false;
  const { data } = await supabase.from("profiles").select("is_admin").eq("id", viewerId).maybeSingle();
  return data?.is_admin === true;
}

async function fetchIdentityRows(supabase: ServerClient, userIds: string[]) {
  const { data: season } = await supabase.from("seasons").select("id").eq("active", true).maybeSingle();
  const [{ data: links }, { data: profs }, { data: levels }, { data: mmrs }, { data: posRows }] = await Promise.all([
    supabase.from("steam_links").select("user_id, persona, avatar_url").in("user_id", userIds),
    // A view pública (Discord primeiro): a RLS de profiles só mostra o nome a admin, ao dono e a coach.
    supabase.from("public_player_identities").select("id, username, avatar_url").in("id", userIds),
    supabase.from("user_levels").select("user_id, total_xp_earned").in("user_id", userIds),
    season?.id
      ? supabase.from("player_season_mmr").select("user_id, mmr").eq("season_id", season.id).in("user_id", userIds)
      : Promise.resolve({ data: [] as { user_id: string; mmr: number }[] }),
    // A colocação na temporada: a medalha de leaderboard (#N) igual à do /ranking.
    supabase.rpc("season_positions" as never, { p_ids: userIds } as never),
  ]);
  return { links: links ?? [], profs: profs ?? [], levels: levels ?? [], mmrs: mmrs ?? [], positions: (posRows ?? []) as { user_id: string; pos: number }[] };
}

/** Nome (Discord antes da Steam), foto, nível da conta e MMR da temporada de quem jogou: a identidade viaja com o jogador. */
async function loadIdentities(supabase: ServerClient, userIds: string[]): Promise<Map<string, Identity>> {
  const out = new Map<string, Identity>();
  if (userIds.length === 0) return out;
  const { links, profs, levels, mmrs, positions } = await fetchIdentityRows(supabase, userIds);
  const xpBy = new Map(levels.map((l) => [l.user_id, xpProgress(l.total_xp_earned ?? 0)]));
  const mmrBy = new Map(mmrs.map((m) => [m.user_id, m.mmr]));
  const posBy = new Map(positions.map((p) => [p.user_id, p.pos]));
  for (const l of links) out.set(l.user_id, { persona: l.persona, avatar_url: l.avatar_url, username: null });
  for (const p of profs) {
    const cur = out.get(p.id);
    out.set(p.id, { persona: cur?.persona ?? null, avatar_url: cur?.avatar_url ?? p.avatar_url, username: p.username });
  }
  for (const uid of userIds) {
    const cur = out.get(uid) ?? { persona: null, avatar_url: null, username: null };
    const xp = xpBy.get(uid);
    out.set(uid, { ...cur, level: xp?.level ?? 1, xpPct: xp?.pct ?? 0, mmr: mmrBy.get(uid) ?? null, position: posBy.get(uid) ?? null });
  }
  return out;
}

/** O mapa de calor de cada jogador (lane_pos sobre o minimapa): a aba Presença. */
function heatmapsOf(rows: MatchPlayerRow[], identityById: Map<string, Identity>, playerFallback: string): PlayerHeatmap[] {
  return rows.map((r) => {
    const hero = getHeroById(r.hero_id);
    const cells = parsePlayerHeatmap(r.raw_opendota);
    const ident = r.user_id ? identityById.get(r.user_id) : null;
    return {
      userId: r.user_id,
      slot: r.player_slot,
      team: r.team,
      playerName: ident?.username ?? ident?.persona ?? r.personaname ?? playerFallback,
      playerAvatar: ident?.avatar_url || null,
      heroId: r.hero_id,
      heroName: hero?.name_pt ?? `Herói ${r.hero_id}`,
      heroIcon: hero?.image_icon ?? null,
      cells,
      hasData: cells.length > 0,
    };
  });
}

const sumKills = (list: MatchPlayerRow[]) => list.reduce((acc, r) => acc + r.kills, 0);

/** A linha do tempo a partir do objeto do OpenDota de cada jogador e do nível-partida (lutas e objetivos). */
function timelineOf(rows: MatchPlayerRow[], details: MatchDetailsRow | null, players: MatchData["players"], matchId: string): TimelineData | null {
  const raws = rows.map((r) => r.raw_opendota).filter((r): r is NonNullable<typeof r> => r !== null);
  return buildTimeline(sourceFromRows(matchId, raws, details, namesFromPlayers(players)));
}

/** A partida montada para a tela; null quando não tem jogador (a página responde 404). */
export async function loadSiteMatch(matchUuid: string, urlId: string, playerFallback: string): Promise<SiteMatch | null> {
  const supabase = await createClient();
  const { rows, meta, details, viewer } = await fetchCore(supabase, matchUuid);
  if (rows.length === 0) return null;
  const userIds = rows.map((r) => r.user_id).filter((v): v is string => Boolean(v));
  const [identityById, viewerIsAdmin] = await Promise.all([loadIdentities(supabase, userIds), isAdmin(supabase, viewer?.id ?? null)]);
  // A posição ATRIBUÍDA no matchmaking é a fonte certa da função (o patrimônio é só reserva).
  const assignedPos = await getAssignedPositionsByDotaMatchId(supabase, meta?.dota_match_id ?? urlId);
  const { players, wards } = assembleMatch(rows, identityById, assignedPos);
  const radiantRows = rows.filter((r) => r.team === "radiant");
  const dotaMatchId = meta?.dota_match_id ?? null;
  const patch = rows[0]?.raw_opendota?.patch;
  return {
    data: {
      players, wards,
      timeline: timelineOf(rows, details, players, dotaMatchId ?? urlId),
      // A reprodução do STRATZ (posições, níveis e chance de vitória): sem o arquivo guardado, null — o replay 2D
      // segue com o .detl do 3D e o gráfico só com ouro e XP. O cron só guarda a partida com a galera; a do site
      // ganha o endereço quando alguém guarda a reprodução dela.
      replay: dotaMatchId ? await replayUrlFor(supabase, dotaMatchId) : null,
      minimap: minimapSrc(typeof patch === "number" ? patch : null),
      objectives: parseObjectives(details?.objectives),
      teamfights: parseTeamfights(details?.teamfights),
      draft: parseDraft(details?.picks_bans),
      radiantWin: meta?.radiant_win ?? radiantRows[0]?.is_winner ?? null,
      dotaMatchId: dotaMatchId ?? urlId,
      mvpUserId: details?.mvp_user_id ?? null,
      heatmaps: heatmapsOf(rows, identityById, playerFallback),
    },
    matchUuid,
    radiantScore: meta?.radiant_score ?? sumKills(radiantRows),
    direScore: meta?.dire_score ?? sumKills(rows.filter((r) => r.team === "dire")),
    durationMin: meta?.duracao_min ?? null,
    enrichedAt: meta?.enriched_at ?? null,
    dotaMatchId,
    bans: dotaMatchId ? await getMatchBans(dotaMatchId) : [],
    avatars: new Map([...identityById].map(([id, ident]) => [id, ident.avatar_url])),
    viewerIsAdmin,
  };
}
