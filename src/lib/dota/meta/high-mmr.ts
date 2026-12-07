// Amostra própria de ranked All Pick que apareceram no feed público /live.
// O MMR vem do lobby, antes da partida acabar, nunca da medalha do jogador.
import { z } from "zod";

export const HIGH_MMR_MIN = 7000;
export const HIGH_MMR_MAX = 8500;
export const HIGH_MMR_DAY = 86_400;
export const HIGH_MMR_CAP = 6_000;
export const HIGH_MMR_RETENTION_DAYS = 35;
// Aviso de amostra inicial; nunca bloqueia a lista de escolhas.
export const HIGH_MMR_EARLY_SAMPLE = 100;
export const HIGH_MMR_MIN_HERO = 20;
const allPick = { lobby_type: z.literal(7), game_mode: z.literal(22) };
const id = z.union([z.number().int().positive().safe(), z.string().regex(/^\d{1,15}$/)]).transform(String);
const epoch = z.number().int().positive();
const mmr = z.number().int().min(HIGH_MMR_MIN).max(HIGH_MMR_MAX);
const pending = z.object({ id, mmr, seen: epoch, attempted: epoch.optional() });
const match = z.object({
  id, mmr, start: epoch,
  picks: z.array(z.tuple([z.number().int().positive(), z.boolean()])).length(10),
});
export const highMmrSummary = z.object({
  patch: z.string().nullable(),
  total: z.number().int().nonnegative(),
  start: epoch,
  mmrMin: mmr.nullable(),
  mmrMax: mmr.nullable(),
  rows: z.array(z.object({id: z.number().int().positive(), picks: z.number().int().positive(), wins: z.number().int().nonnegative()})).max(256),
});

export const highMmrState = z.object({
  pending: z.array(pending).max(250),
  matches: z.array(match).max(HIGH_MMR_CAP),
  summary: highMmrSummary.optional(),
});
export type HighMmrState = z.infer<typeof highMmrState>;
export type HighMmrMatch = z.infer<typeof match>;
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
export function liveCandidates(data: unknown, now: number): HighMmrState["pending"] {
  if (!Array.isArray(data)) throw new Error("Feed público de partidas em formato inesperado");
  return data.flatMap((value) => {
    const r = live.safeParse(value);
    return r.success ? [{id: r.data.match_id, mmr: r.data.average_mmr, seen: now}] : [];
  });
}

export function finishedMatch(raw: unknown, candidate: HighMmrState["pending"][number], now: number): HighMmrMatch | null {
  const d = detail.safeParse(raw);
  if (!d.success || d.data.match_id !== candidate.id) return null;
  const m = d.data;
  if (m.start_time < candidate.seen - 12 * 3600 || m.start_time + m.duration > now) return null;
  if (new Set(m.players.map((p) => p.player_slot)).size !== 10 || new Set(m.players.map((p) => p.hero_id)).size !== 10) return null;
  return {id: candidate.id, mmr: candidate.mmr, start: m.start_time, picks: m.players.map((p) => [p.hero_id, (p.player_slot < 128) === m.radiant_win])};
}

export function sampleWindow(matches: HighMmrMatch[], now: number, patchStart: number) {
  const start = Math.max(now - HIGH_MMR_RETENTION_DAYS * HIGH_MMR_DAY, patchStart);
  const unique = new Map(matches.filter((m) => m.start >= start && m.start <= now).map((m) => [m.id, m]));
  const sample = [...unique.values()];
  const heroes = new Map<number, {id: number; picks: number; wins: number}>();
  for (const m of sample) for (const [id, win] of m.picks) {
    const row = heroes.get(id) ?? {id, picks: 0, wins: 0};
    row.picks++;
    row.wins += Number(win);
    heroes.set(id, row);
  }
  return {
    total: sample.length, start,
    mmrMin: sample.length ? Math.min(...sample.map(m => m.mmr)) : null,
    mmrMax: sample.length ? Math.max(...sample.map(m => m.mmr)) : null,
    rows: [...heroes.values()].sort((a,b) => b.picks-a.picks || a.id-b.id),
  };
}
