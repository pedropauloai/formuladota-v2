// Feed de partidas (rota /partidas): "acontecendo agora" (live) + histórico.
// Lê via RPCs públicas live_matches() / recent_matches() (migration 099) — matches
// tem RLS restrita, as RPCs (SECURITY DEFINER) expõem só o preview público.

import { createClient } from "@/lib/supabase/server";
import { xpProgress } from "@/lib/levels";

export interface LivePlayer {
  userId: string | null;
  team: "radiant" | "dire" | "spectator";
  name: string;
  avatar: string | null;
  level: number;
  /** Progresso 0..1 do nível atual — pro anel de XP preencher. */
  xpPct: number;
  /** MMR atual da temporada (pra medalha do rank). null = sem MMR. */
  mmr: number | null;
  /** Jogador banido (behavior_status='banned') — marca pública no card. */
  banned: boolean;
}

export interface LiveMatch {
  dotaMatchId: string;
  name: string | null;
  startedAt: string | null;
  players: LivePlayer[];
  /** Média de MMR de cada time (dos jogadores com MMR). null = sem dado. */
  radiantAvg: number | null;
  direAvg: number | null;
}

export interface HistoryPlayer {
  userId: string | null;
  team: "radiant" | "dire" | "spectator";
  heroId: number | null;
  isWinner: boolean;
  kills: number;
  deaths: number;
  assists: number;
  mmrChange: number | null;
  name: string;
  avatar: string | null;
  level: number;
  /** Progresso 0..1 do nível atual — pro anel de XP preencher. */
  xpPct: number;
  /** MMR atual da temporada (pra medalha do rank). null = sem MMR. */
  mmr: number | null;
  /** Colocação 1-based na season — pra medalha de leaderboard (#N) IGUAL ao /ranking. */
  position: number | null;
  /** Jogador banido (behavior_status='banned') — marca pública no card. */
  banned: boolean;
}

export interface HistoryMatch {
  dotaMatchId: string;
  radiantWin: boolean | null;
  radiantScore: number | null;
  direScore: number | null;
  durationMin: number | null;
  date: string | null;
  /** Média de MMR de cada time no momento da partida (favorito/zebra). */
  radiantAvg: number | null;
  direAvg: number | null;
  /** Jogador MVP (maior desempenho da partida). null = sem MVP definido. */
  mvpUserId: string | null;
  players: HistoryPlayer[];
}

export async function getLiveMatches(): Promise<LiveMatch[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("live_matches");
  const rows = (data ?? []) as {
    dota_match_id: string;
    name: string | null;
    started_at: string | null;
    players: {
      user_id: string | null;
      team: string;
      name: string;
      avatar: string | null;
      level: number | null;
      total_xp?: number | null;
      mmr: number | null;
      banned?: boolean;
    }[];
  }[];
  return rows.map((r) => {
    const players = (r.players ?? []).map((p) => ({
      userId: p.user_id,
      team: (p.team === "dire" ? "dire" : p.team === "spectator" ? "spectator" : "radiant") as
        | "radiant"
        | "dire"
        | "spectator",
      name: p.name,
      avatar: p.avatar,
      level: p.level ?? 1,
      xpPct: xpProgress(p.total_xp ?? 0).pct,
      mmr: p.mmr ?? null,
      banned: Boolean(p.banned),
    }));
    return {
      dotaMatchId: r.dota_match_id,
      name: r.name,
      startedAt: r.started_at,
      players,
      // Ao vivo o MMR do momento não está gravado → média do MMR atual dos jogadores.
      radiantAvg: teamAvg(players, "radiant"),
      direAvg: teamAvg(players, "dire"),
    };
  });
}

/** Colocação 1-based na season ativa por user_id (RPC season_positions, migration 150) —
 *  mesma regra do /ranking, pra a medalha de leaderboard (#N) bater no feed. */
async function seasonPositions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[]
): Promise<Record<string, number>> {
  if (ids.length === 0) return {};
  const { data } = await supabase.rpc("season_positions" as never, { p_ids: ids } as never);
  const rows = (data ?? []) as { user_id: string; pos: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.user_id] = r.pos;
  return out;
}

/** Média (arredondada) do MMR dos jogadores de um time; null se ninguém tem MMR. */
function teamAvg(
  players: { team: string; mmr: number | null }[],
  team: "radiant" | "dire"
): number | null {
  const xs = players.filter((p) => p.team === team && typeof p.mmr === "number").map((p) => p.mmr as number);
  if (xs.length === 0) return null;
  return Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
}

type RecentRow = {
  dota_match_id: string;
  radiant_win: boolean | null;
  radiant_score: number | null;
  dire_score: number | null;
  duration_min: number | null;
  date: string | null;
  radiant_avg_mmr: number | null;
  dire_avg_mmr: number | null;
  mvp_user_id: string | null;
  players: {
    user_id: string | null;
    team: string;
    hero_id: number | null;
    is_winner: boolean;
    kills: number;
    deaths: number;
    assists: number;
    mmr_change: number | null;
    name: string;
    avatar: string | null;
    level: number | null;
    total_xp?: number | null;
    mmr: number | null;
    banned?: boolean;
  }[];
};

function scoreFrom(row: RecentRow) {
  return {
    dotaMatchId: row.dota_match_id,
    radiantWin: row.radiant_win,
    radiantScore: row.radiant_score,
    direScore: row.dire_score,
    durationMin: row.duration_min,
  };
}

type HistorySide = "radiant" | "dire";

function heroesFromRoster(players: RecentRow["players"], side: HistorySide) {
  // A ordem do RPC é player_slot; espectador nunca ocupa uma das cinco vagas.
  return (Array.isArray(players) ? players : [])
    .filter((player) => player.team === side)
    .slice(0, 5)
    .map((player) => player.hero_id);
}

// Uma chamada à mesma fonte de /partidas. A capa só recebe placar e heróis,
// sem hidratar perfis, consultar posição da temporada ou ler a party.
export async function getRecentScores(limit: number) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recent_matches", { p_limit: limit, p_offset: 0 });
  if (error || !Array.isArray(data)) return null;
  return (data as RecentRow[]).map((row) => ({
    ...scoreFrom(row),
    radiantHeroes: heroesFromRoster(row.players, "radiant"),
    direHeroes: heroesFromRoster(row.players, "dire"),
  }));
}

export async function getRecentMatches(limit = 20, offset = 0): Promise<HistoryMatch[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("recent_matches", { p_limit: limit, p_offset: offset });
  const rows = (data ?? []) as RecentRow[];
  // Posições da season (1 chamada) pra medalha de leaderboard idêntica ao /ranking.
  const allIds = [
    ...new Set(
      rows.flatMap((r) => (r.players ?? []).map((p) => p.user_id).filter((u): u is string => Boolean(u)))
    ),
  ];
  const posMap = await seasonPositions(supabase, allIds);
  return rows.map((r) => ({
    ...scoreFrom(r),
    date: r.date,
    radiantAvg: r.radiant_avg_mmr ?? null,
    direAvg: r.dire_avg_mmr ?? null,
    mvpUserId: r.mvp_user_id ?? null,
    players: (r.players ?? []).map((p) => ({
      userId: p.user_id,
      team: p.team === "dire" ? "dire" : p.team === "spectator" ? "spectator" : "radiant",
      heroId: p.hero_id,
      isWinner: p.is_winner,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      mmrChange: p.mmr_change,
      name: p.name,
      avatar: p.avatar,
      level: p.level ?? 1,
      xpPct: xpProgress(p.total_xp ?? 0).pct,
      mmr: p.mmr ?? null,
      position: p.user_id ? posMap[p.user_id] ?? null : null,
      banned: Boolean(p.banned),
    })),
  }));
}
