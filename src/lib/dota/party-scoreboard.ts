// Placar de uma partida com a galera (party_participacoes) a partir da resposta do OpenDota guardada no
// cache (party_match_raw): as mesmas linhas de match_players que o placar das partidas do site monta,
// sem nada de MMR. Regra pura: a página monta com isto e o teste confere com partidas reais.

import { normalizePlayers, type OpenDotaMatch } from "./opendota";
import { assembleMatch, type Identity, type MatchPlayerRow } from "./assemble-match";
import type { AdvantageSeries, PlayerFull, RawOD } from "./match-stats";
import type { Ward } from "./match-vision";
import type { PlayerSeries } from "./match-series";
import { parsePlayerHeatmap, type PlayerHeatmap } from "./match-heatmap";
import {
  parseDraft,
  parseObjectives,
  parseTeamfights,
  type DraftPick,
  type ObjectiveEvent,
  type TeamfightView,
} from "./match-objectives";
import { MATCH_TABS, type MatchTabId } from "./match-tabs";
import { minimapSrc } from "./match-vision";
import { isParsedMatch } from "./party-match-cache";
import { buildTimeline, namesFromPlayers, sourceFromMatch } from "./timeline/build";
import type { TimelineData } from "./timeline/types";

// A Valve manda esta conta no lugar de quem joga anônimo.
const ANONYMOUS = 4294967295;

export interface PartyScoreboardContext {
  /** Conta da Steam (32 bits) de quem vinculou no site → o user_id. */
  userByAccount: ReadonlyMap<number, string>;
  /** Nome e foto do site de cada user_id (getIdentityMap). */
  identities: ReadonlyMap<string, { name: string; avatarUrl: string | null }>;
  /** Nível da conta de cada user_id. */
  levels: ReadonlyMap<string, { level: number; pct: number }>;
  /** O PPA: a conta em que ele jogou esta partida e como ele aparece no site (o nick e o retrato da loja). */
  owner: { accountId: number; userId: string; name: string; avatarUrl: string } | null;
}

export interface PartyScoreboard {
  dotaMatchId: string;
  /** O replay já foi analisado: as abas de rota, gráficos, visão e lutas têm o que mostrar. */
  parsed: boolean;
  radiantWin: boolean | null;
  radiantScore: number;
  direScore: number;
  durationMin: number | null;
  /** Início da partida em segundos desde 1970, como o OpenDota manda. */
  startTime: number | null;
  players: PlayerFull[];
  advantage: AdvantageSeries;
  wards: Ward[];
  series: PlayerSeries[];
  heatmaps: PlayerHeatmap[];
  objectives: ObjectiveEvent[];
  teamfights: TeamfightView[];
  draft: { radiant: DraftPick[]; dire: DraftPick[] };
  /** A linha do tempo da aba Gráficos; null sem a análise do replay. */
  timeline: TimelineData | null;
  /** A imagem do minimapa do patch da partida. */
  minimap: string;
  /** O endereço da reprodução do STRATZ (posições, níveis e chance de vitória); null sem o arquivo guardado. */
  replay: string | null;
  /** As abas com dado, na ordem da barra. */
  tabs: MatchTabId[];
}

const int = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : null);
const players = (match: Record<string, unknown>): Record<string, unknown>[] =>
  Array.isArray(match.players) ? match.players.filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === "object") : [];

/** A conta (32 bits) de quem jogou; null quando joga anônimo. */
function accountOf(p: Record<string, unknown>): number | null {
  const account = int(p.account_id);
  return account !== null && account > 0 && account !== ANONYMOUS ? account : null;
}

/** As contas da Steam da partida, sem as anônimas: é por elas que o site acha quem tem conta. */
export function matchAccounts(match: Record<string, unknown>): number[] {
  return players(match).map(accountOf).filter((a): a is number => a !== null);
}

/** O PPA é a primeira conta da lista dele que aparece na partida (as próprias antes das emprestadas). */
export function ppaAccountIn(match: Record<string, unknown>, searchOrder: readonly number[]): number | null {
  const accounts = new Set(matchAccounts(match));
  return searchOrder.find((id) => accounts.has(id)) ?? null;
}

function rowsFrom(match: Record<string, unknown>, users: ReadonlyMap<number, string>): MatchPlayerRow[] {
  const raw = players(match);
  return normalizePlayers({ ...match, players: raw } as unknown as OpenDotaMatch).map((p, i) => {
    const account = accountOf(raw[i] ?? {});
    return {
      user_id: account === null ? null : users.get(account) ?? null,
      team: p.team,
      player_slot: p.player_slot,
      is_winner: p.is_winner,
      hero_id: p.hero_id,
      personaname: p.personaname,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      last_hits: p.last_hits,
      denies: p.denies,
      gold_per_min: p.gold_per_min,
      xp_per_min: p.xp_per_min,
      net_worth: p.net_worth,
      level: p.level,
      hero_damage: p.hero_damage,
      hero_healing: p.hero_healing,
      tower_damage: p.tower_damage,
      items: { inventory: p.items.inventory, neutral: p.items.neutral },
      mmr_change: null,
      raw_opendota: (raw[i] ?? {}) as RawOD,
    };
  });
}

/** Nome, foto e nível do site para quem tem conta; o PPA com o nick e o retrato da loja. Sem MMR. */
function identitiesFor(rows: MatchPlayerRow[], ctx: PartyScoreboardContext): Map<string, Identity> {
  const out = new Map<string, Identity>();
  for (const userId of new Set(rows.map((r) => r.user_id).filter((id): id is string => id !== null))) {
    const owner = ctx.owner?.userId === userId ? ctx.owner : null;
    const site = ctx.identities.get(userId);
    const level = ctx.levels.get(userId);
    out.set(userId, {
      persona: null,
      username: owner?.name ?? site?.name ?? null,
      avatar_url: owner?.avatarUrl ?? site?.avatarUrl ?? null,
      level: level?.level ?? 1,
      xpPct: level?.pct ?? 0,
      mmr: null,
      position: null,
    });
  }
  return out;
}

type TabData = Pick<PartyScoreboard, "players" | "advantage" | "wards" | "heatmaps" | "teamfights" | "objectives" | "draft">;

/** Só as abas com o que mostrar: sem a análise do replay ficam a visão geral, as skills, o draft e os benchmarks. */
function tabsFor(v: TabData): MatchTabId[] {
  const has: Record<Exclude<MatchTabId, "replay">, boolean> = {
    overview: true,
    mmr: false,
    performance: v.players.some((p) => p.performance.laneName !== null || p.performance.apm !== null || p.performance.teamfightPct !== null),
    graphs: v.advantage.minutes.length > 0,
    builds: v.players.some((p) => p.skills.length > 0 || p.boots !== null || p.importantItems.length > 0),
    combat: v.players.some((p) => p.combat.damageTaken > 0 || p.combat.heroHits > 0),
    maps: v.wards.length > 0,
    presence: v.heatmaps.some((h) => h.hasData),
    teamfights: v.teamfights.length > 0,
    objectives: v.objectives.length > 0,
    draft: v.draft.radiant.length + v.draft.dire.length > 0,
    benchmarks: v.players.some((p) => p.benchmarks.some((b) => b.raw > 0 || b.pct > 0)),
  };
  return MATCH_TABS.filter((tab) => has[tab]);
}

export function buildPartyScoreboard(match: Record<string, unknown>, ctx: PartyScoreboardContext): PartyScoreboard {
  const users = new Map(ctx.userByAccount);
  // A conta em que o PPA jogou é dele nesta partida, mesmo vinculada a outra pessoa (conta emprestada).
  if (ctx.owner) users.set(ctx.owner.accountId, ctx.owner.userId);
  const rows = rowsFrom(match, users);
  const { players: assembled, advantage, wards, series } = assembleMatch(rows, identitiesFor(rows, ctx));
  const heatmaps: PlayerHeatmap[] = rows.map((r, i) => {
    const p = assembled[i];
    const cells = parsePlayerHeatmap(r.raw_opendota);
    return {
      userId: r.user_id,
      slot: r.player_slot,
      team: r.team,
      playerName: p?.name ?? "",
      playerAvatar: p?.avatar ?? null,
      heroId: p?.heroId ?? 0,
      heroName: p?.heroName ?? "",
      heroIcon: p?.heroIcon ?? null,
      cells,
      hasData: cells.length > 0,
    };
  });
  const kills = (team: "radiant" | "dire") => assembled.filter((p) => p.team === team).reduce((sum, p) => sum + p.kills, 0);
  const duration = int(match.duration);
  const view = {
    players: assembled,
    advantage,
    wards,
    heatmaps,
    teamfights: parseTeamfights(match.teamfights),
    objectives: parseObjectives(match.objectives),
    draft: parseDraft(match.picks_bans),
  };
  return {
    ...view,
    series,
    dotaMatchId: String(int(match.match_id) ?? ""),
    parsed: isParsedMatch(match),
    radiantWin: typeof match.radiant_win === "boolean" ? match.radiant_win : null,
    radiantScore: int(match.radiant_score) ?? kills("radiant"),
    direScore: int(match.dire_score) ?? kills("dire"),
    durationMin: duration === null ? null : Math.round(duration / 60),
    startTime: int(match.start_time),
    timeline: buildTimeline(sourceFromMatch(match, namesFromPlayers(assembled))),
    minimap: minimapSrc(int(match.patch)),
    replay: null,
    tabs: tabsFor(view),
  };
}
