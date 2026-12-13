// Amostra própria de ranked All Pick que apareceram no feed público /live.
// O MMR vem do lobby, antes da partida acabar, nunca da medalha do jogador.
import { z } from "zod";

export const HIGH_MMR_MIN = 7000;
export const HIGH_MMR_MAX = 8500;
// Aviso de amostra inicial; nunca bloqueia a lista de escolhas.
export const HIGH_MMR_EARLY_SAMPLE = 100;
export const HIGH_MMR_MIN_HERO = 20;
const allPick = { lobby_type: z.literal(7), game_mode: z.literal(22) };
const id = z.union([z.number().int().positive().safe(), z.string().regex(/^\d{1,15}$/)]).transform(String);
const epoch = z.number().int().positive();
const mmr = z.number().int().min(HIGH_MMR_MIN).max(HIGH_MMR_MAX);
export const highMmrPending = z.object({ id, mmr, seen: epoch, attempted: epoch.optional() });
export const HIGH_MMR_POSITIONS = [1, 2, 3, 4, 5] as const;
const position = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
export type HighMmrPosition = z.infer<typeof position>;
const heroRow = z.object({id: z.number().int().positive(), picks: z.number().int().positive(), wins: z.number().int().nonnegative()});
export const highMmrMatch = z.object({
  id, mmr, start: epoch,
  picks: z.array(z.tuple([z.number().int().positive(), z.boolean()])).length(10),
  positions: z.array(position).length(10).optional(),
  rolesAttempted: epoch.optional(),
});
export const highMmrSummary = z.object({
  patch: z.string().nullable(),
  total: z.number().int().nonnegative(),
  start: epoch,
  mmrMin: mmr.nullable(),
  mmrMax: mmr.nullable(),
  rows: z.array(heroRow).max(256),
  withPositions: z.number().int().nonnegative().optional(),
  byPosition: z.array(z.array(heroRow).max(256)).length(5).optional(),
});

export const highMmrState = z.object({
  pending: z.array(highMmrPending).max(250),
  matches: z.array(highMmrMatch),
  summary: highMmrSummary.optional(),
});
export type HighMmrState = z.infer<typeof highMmrState>;
export type HighMmrMatch = z.infer<typeof highMmrMatch>;
const live = z.object({
  ...allPick, match_id: id, average_mmr: mmr, league_id: z.literal(0),
  is_watch_eligible: z.literal(true), is_player_draft: z.literal(false),
});
const detail = z.object({
  ...allPick, match_id: id, start_time: epoch, duration: z.number().int().min(600),
  radiant_win: z.boolean(),
  players: z.array(z.object({
    hero_id: z.number().int().positive(),
    player_slot: z.number().int().refine((s) => (s >= 0 && s <= 4) || (s >= 128 && s <= 132)),
  })).length(10),
});
export function scanLive(data: unknown, now: number) {
  if (!Array.isArray(data)) throw new Error("Feed público de partidas em formato inesperado");
  const rejeitadas = { modo_ou_lobby: 0, mmr_ausente_ou_fora: 0, outros_requisitos: 0 };
  const candidates: HighMmrState["pending"] = [];
  for (const value of data) {
    const r = live.safeParse(value);
    if (r.success) {
      candidates.push({id: r.data.match_id, mmr: r.data.average_mmr, seen: now});
      continue;
    }
    // Uma entrada entra em só um grupo. Primeiro modo/lobby, depois MMR;
    // payload inteiro malformado e demais requisitos ficam no terceiro grupo.
    const fields = new Set(r.error.issues.map(issue => issue.path[0]));
    if (fields.has("lobby_type") || fields.has("game_mode")) rejeitadas.modo_ou_lobby++;
    else if (fields.has("average_mmr")) rejeitadas.mmr_ausente_ou_fora++;
    else rejeitadas.outros_requisitos++;
  }
  return { candidates, rejeitadas };
}

export function liveCandidates(data: unknown, now: number): HighMmrState["pending"] {
  return scanLive(data, now).candidates;
}

export function finishedMatch(raw: unknown, candidate: HighMmrState["pending"][number], now: number): HighMmrMatch | null {
  const d = detail.safeParse(raw);
  if (!d.success || d.data.match_id !== candidate.id) return null;
  const m = d.data;
  if (m.start_time < candidate.seen - 12 * 3600 || m.start_time + m.duration > now) return null;
  if (new Set(m.players.map((p) => p.player_slot)).size !== 10 || new Set(m.players.map((p) => p.hero_id)).size !== 10) return null;
  return {id: candidate.id, mmr: candidate.mmr, start: m.start_time, picks: m.players.map((p) => [p.hero_id, (p.player_slot < 128) === m.radiant_win])};
}

// STRATZ supplies the positions, never the numeric MMR. Accept only an exact cross-match
// of heroes with one of every position on each team; do not guess from picks or from medals.
const stratzMatch = z.object({
  id,
  players: z.array(z.object({heroId: z.number().int().positive(), position: z.string().regex(/^POSITION_[1-5]$/)})).length(10),
});
export function positionsFromStratz(raw: unknown, match: HighMmrMatch): HighMmrPosition[] | undefined {
  const parsed = stratzMatch.safeParse(raw);
  if (!parsed.success || parsed.data.id !== match.id) return;
  const index = new Map(parsed.data.players.map(p => [p.heroId, Number(p.position.slice(-1)) as HighMmrPosition]));
  if (index.size !== 10) return;
  const roles = match.picks.map(([hero]) => index.get(hero));
  if (roles.some(role => role === undefined)) return;
  const aligned = roles as HighMmrPosition[];
  for (const result of [true, false]) {
    if (new Set(aligned.filter((_, i) => match.picks[i]?.[1] === result)).size !== 5) return;
  }
  return aligned;
}

export type HighMmrHeroRow = z.infer<typeof heroRow>;

function countHero(rows: Map<number, HighMmrHeroRow>, id: number, win: boolean) {
  const row = rows.get(id) ?? {id, picks: 0, wins: 0};
  row.picks++;
  row.wins += Number(win);
  rows.set(id, row);
}
const ordered = (rows: Map<number, HighMmrHeroRow>) =>
  [...rows.values()].sort((a, b) => b.picks - a.picks || b.wins - a.wins || a.id - b.id);

export function sampleWindow(matches: HighMmrMatch[], now: number, patchStart: number) {
  const start = patchStart;
  const unique = new Map(matches.filter((m) => m.start >= start && m.start <= now).map((m) => [m.id, m]));
  const sample = [...unique.values()];
  const heroes = new Map<number, HighMmrHeroRow>();
  const roles = HIGH_MMR_POSITIONS.map(() => new Map<number, HighMmrHeroRow>());
  let withPositions = 0;
  for (const m of sample) {
    if (m.positions) withPositions++;
    m.picks.forEach(([id, win], i) => {
      countHero(heroes, id, win);
      const role = m.positions?.[i];
      const target = role && roles[role - 1];
      if (target) countHero(target, id, win);
    });
  }
  return {
    total: sample.length, start,
    mmrMin: sample.length ? Math.min(...sample.map(m => m.mmr)) : null,
    mmrMax: sample.length ? Math.max(...sample.map(m => m.mmr)) : null,
    rows: ordered(heroes),
    withPositions,
    byPosition: roles.map(ordered),
  };
}
