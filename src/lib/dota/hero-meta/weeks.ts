// A janela da build: a STRATZ só agrega build e confronto por semana (quinta 00:00 UTC até a quarta). Lógica pura.
// Regra de não misturar patches: só entra a semana que começou depois do patch; a semana da troca mistura os
// dois e fica de fora, como o dia da troca no /meta. Patch sem semana inteira ainda mostra a última semana
// inteira do patch anterior, com aviso.

import type { DotaPatch } from "../meta-period";
import { dayStartMs, shiftDay, utcDay } from "../meta/days";
import { sortPatches } from "../meta/windows";

const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;
/** Semanas somadas na janela (e guardadas no banco): as mais novas. */
export const MAX_WEEKS = 4;
// 01/01/1970 foi uma quinta-feira: a semana da STRATZ é múltiplo de 7 dias desde o começo do relógio.
const EPOCH_THURSDAY_MS = 0;

export interface BuildWindow {
  patch: string;
  /** Começo de cada semana (AAAA-MM-DD, a quinta), da mais velha para a mais nova. */
  weeks: string[];
  start: string;
  /** Último dia com partida na janela: hoje, se a semana mais nova ainda está aberta. */
  end: string;
  open: boolean;
  /** O patch atual ainda não tem semana inteira: a janela é do patch anterior. */
  fallback: boolean;
}

/** A quinta-feira (UTC) que começa a semana da STRATZ em que `ms` cai. */
export function weekStartOf(ms: number): string {
  const weeks = Math.floor((ms - EPOCH_THURSDAY_MS) / WEEK_MS);
  return utcDay(EPOCH_THURSDAY_MS + weeks * WEEK_MS);
}

/** O argumento `week` das consultas da STRATZ: o começo da semana em segundos. */
export function weekStartSeconds(week: string): number {
  return dayStartMs(week) / 1000;
}

export function weekEndMs(week: string): number {
  return dayStartMs(week) + WEEK_MS;
}

/** Semanas que começam em `fromMs` ou depois e acabam até `untilMs` (ou começam até ele, se aberta vale). */
function weeksBetween(fromMs: number, untilMs: number, allowOpen: boolean): string[] {
  const out: string[] = [];
  let week = weekStartOf(fromMs);
  if (dayStartMs(week) < fromMs) week = shiftDay(week, 7);
  while (allowOpen ? dayStartMs(week) <= untilMs : weekEndMs(week) <= untilMs) {
    out.push(week);
    week = shiftDay(week, 7);
  }
  return out;
}

function windowOf(patch: DotaPatch, weeks: string[], nowMs: number, fallback: boolean): BuildWindow {
  const kept = weeks.slice(-MAX_WEEKS);
  const last = kept[kept.length - 1] ?? "";
  const open = weekEndMs(last) > nowMs;
  return {
    patch: patch.name,
    weeks: kept,
    start: kept[0] ?? "",
    end: open ? utcDay(nowMs) : shiftDay(last, 6),
    open,
    fallback,
  };
}

/** A janela da build para agora: as semanas inteiras do patch atual, ou as do anterior quando ainda não há. */
export function buildWindow(patches: DotaPatch[], now: Date): BuildWindow | null {
  const sorted = sortPatches(patches);
  const nowMs = now.getTime();
  const index = sorted.findLastIndex((p) => Date.parse(p.startedAt) <= nowMs);
  const current = sorted[index];
  if (!current) return null;
  const weeks = weeksBetween(Date.parse(current.startedAt), nowMs, true);
  if (weeks.length > 0) return windowOf(current, weeks, nowMs, false);
  const previous = index > 0 ? sorted[index - 1] : undefined;
  if (!previous) return null;
  const before = weeksBetween(Date.parse(previous.startedAt), Date.parse(current.startedAt), false);
  return before.length > 0 ? windowOf(previous, before, nowMs, true) : null;
}

/** O começo do patch em vigor, em segundos (0 sem patch): as partidas do topo de antes dele ficam de fora. */
export function currentPatchStart(patches: DotaPatch[], now: Date): number {
  const current = sortPatches(patches).findLast((p) => Date.parse(p.startedAt) <= now.getTime());
  return current ? Date.parse(current.startedAt) / 1000 : 0;
}
