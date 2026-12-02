// O que a rodada do cron busca na STRATZ para as fichas de herói. Lógica pura: o cron decide com isto e o teste
// confere sem rede. A fila mora no banco: uma linha vazia por combinação e semana (seedRows), com as partidas
// esperadas, e a rodada lê só as poucas candidatas. Ordem: o que uma visita pediu e não tem dado; a linha nunca
// buscada; a semana que acabou (uma última busca, e ela fecha); a semana aberta buscada há mais de 24 horas.
// Freio da cota: abaixo de 3.000 chamadas restantes no dia, só o pedido de visita, para não comer a cota da
// reprodução das partidas e do perfil.

import type { DayStat } from "../meta/days";
import type { BuildPair } from "./faixas";
import { matchLimitFor } from "./stratz-build";
import { weekEndMs, type BuildWindow } from "./weeks";

export const MAX_BUILDS_PER_ROUND = 6;
/** Função com menos que isso das partidas do herói na faixa só entra quando alguém pede numa visita. */
export const MIN_POSITION_SHARE = 0.1;
export const REFRESH_EVERY_MS = 24 * 60 * 60 * 1000;
export const RETRY_AFTER_MS = 10 * 60 * 1000;
export const BUDGET_BRAKE = 3000;

export interface Combo {
  heroId: number;
  position: number;
  pair: BuildPair;
  /** Partidas esperadas por semana (do dia a dia da lista), para o corte por célula de minuto. */
  expected: number;
}

export interface WeekRowState {
  heroId: number;
  position: number;
  pair: BuildPair;
  week: string;
  kind: "build" | "matchup";
  /** Partidas da semana na última busca; antes dela, as esperadas da semeadura. */
  sample: number;
  refreshedAt: string | null;
  closed: boolean;
  requestedAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
}

export interface BuildJob {
  heroId: number;
  position: number;
  pair: BuildPair;
  week: string;
  matchLimit: number;
  /** Os confrontos do herói na faixa vão na mesma chamada (markMatchups). */
  withMatchups: boolean;
  /** A semana já acabou: esta busca é a última, e a linha fecha. */
  final: boolean;
}

export interface RoundInput {
  now: Date;
  window: BuildWindow | null;
  /** As linhas candidatas da fila (o cron lê só estas, não a fila inteira). */
  rows: WeekRowState[];
  /** O último x-ratelimit-remaining-day da STRATZ; null quando não se sabe. */
  remainingDay: number | null;
}

export interface RoundPlan {
  builds: BuildJob[];
  braked: boolean;
}

/** As combinações de uma faixa a partir do período somado da lista (`days` dias). */
export function combosFromStats(stats: DayStat[], days: number, pair: BuildPair): Combo[] {
  const byHero = new Map<number, Array<[number, number]>>();
  for (const [heroId, position, matches] of stats) {
    if (position < 1 || position > 5 || matches <= 0) continue;
    byHero.set(heroId, [...(byHero.get(heroId) ?? []), [position, matches]]);
  }
  const perWeek = days > 0 ? 7 / days : 1;
  const out: Combo[] = [];
  for (const [heroId, positions] of byHero) {
    const total = positions.reduce((s, [, m]) => s + m, 0);
    for (const [position, matches] of positions.filter(([, m]) => m / total >= MIN_POSITION_SHARE).sort((a, b) => b[1] - a[1])) {
      out.push({ heroId, position, pair, expected: Math.round(matches * perWeek) });
    }
  }
  return out;
}

/** A linha vazia de cada combinação em cada semana da janela: a fila do cron (o banco ignora a que já existe). */
export function seedRows(
  combos: Combo[],
  window: BuildWindow | null
): Array<{ hero_id: number; position: number; bracket: BuildPair; week_start: string; kind: "build"; sample: number }> {
  return (window?.weeks ?? []).flatMap((week) =>
    combos.map((c) => ({ hero_id: c.heroId, position: c.position, bracket: c.pair, week_start: week, kind: "build" as const, sample: c.expected }))
  );
}

const key = (r: { heroId: number; position: number; pair: string; week: string }) => `${r.heroId}:${r.position}:${r.pair}:${r.week}`;
const ms = (iso: string | null) => (iso ? Date.parse(iso) : 0);

function failedRecently(r: Pick<WeekRowState, "lastError" | "lastAttemptAt">, nowMs: number): boolean {
  return r.lastError !== null && nowMs - ms(r.lastAttemptAt) < RETRY_AFTER_MS;
}

/** A prioridade da linha (0 vem antes), ou null quando está em dia, fechada ou com falha recente. */
function dueRank(r: WeekRowState, nowMs: number): number | null {
  if (r.closed || failedRecently(r, nowMs)) return null;
  const ended = weekEndMs(r.week) <= nowMs;
  if (r.refreshedAt === null) return r.requestedAt !== null ? 0 : 1;
  if (ended && ms(r.refreshedAt) < weekEndMs(r.week)) return 2;
  if (!ended && nowMs - ms(r.refreshedAt) >= REFRESH_EVERY_MS) return 3;
  return null;
}

export function planRound(input: RoundInput): RoundPlan {
  const nowMs = input.now.getTime();
  const braked = input.remainingDay !== null && input.remainingDay < BUDGET_BRAKE;
  const weeks = input.window?.weeks ?? [];
  const ranked = input.rows.flatMap((r) => {
    const rank = r.kind === "build" && weeks.includes(r.week) ? dueRank(r, nowMs) : null;
    if (rank === null || (braked && rank !== 0)) return [];
    return [{ r, rank, at: rank === 0 ? ms(r.requestedAt) : ms(r.refreshedAt) }];
  });
  ranked.sort((a, b) => a.rank - b.rank || a.at - b.at);
  const seen = new Set<string>();
  const builds: BuildJob[] = [];
  for (const { r } of ranked) {
    if (seen.has(key(r)) || builds.length >= MAX_BUILDS_PER_ROUND) continue;
    seen.add(key(r));
    const final = weekEndMs(r.week) <= nowMs;
    builds.push({ heroId: r.heroId, position: r.position, pair: r.pair, week: r.week, matchLimit: matchLimitFor(r.sample), withMatchups: false, final });
  }
  return { builds, braked };
}

/** Liga os confrontos na primeira busca de cada herói, faixa e semana cujo confronto está vencido (ou não existe). */
export function markMatchups(jobs: BuildJob[], matchupRows: WeekRowState[], now: Date): BuildJob[] {
  const nowMs = now.getTime();
  const rows = new Map(matchupRows.filter((r) => r.kind === "matchup").map((r) => [`${r.heroId}:${r.pair}:${r.week}`, r]));
  const taken = new Set<string>();
  return jobs.map((j) => {
    const k = `${j.heroId}:${j.pair}:${j.week}`;
    const row = rows.get(k);
    const due = !row || dueRank(row, nowMs) !== null;
    if (!due || taken.has(k)) return j;
    taken.add(k);
    return { ...j, withMatchups: true };
  });
}

export interface RecentRowState {
  heroId: number;
  position: number;
  refreshedAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
}

/** A combinação de Divino e Imortal cujas partidas recentes a rodada busca (guia + lote), ou null. */
export function planRecent(now: Date, rows: RecentRowState[], remainingDay: number | null): { heroId: number; position: number } | null {
  if (remainingDay !== null && remainingDay < BUDGET_BRAKE) return null;
  const nowMs = now.getTime();
  const due = rows
    .filter((r) => !failedRecently(r, nowMs) && (r.refreshedAt === null || nowMs - ms(r.refreshedAt) >= REFRESH_EVERY_MS))
    .sort((a, b) => ms(a.refreshedAt) - ms(b.refreshedAt))[0];
  return due ? { heroId: due.heroId, position: due.position } : null;
}
