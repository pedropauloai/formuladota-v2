// Onde cada herói está num segundo qualquer, a partir da reprodução compacta: o registro do STRATZ só vem quando o
// herói muda de célula, então entre dois registros seguidos (até 2 s) ele anda em linha reta, e parado fica no ponto.
// Pulo grande (blink, teleporte) não vira deslize. Morto, some; renasceu, aparece na fonte. Roda a cada quadro do
// tocar, então só busca binária.

import { countUntil } from "./instant";
import type { ReplayPlayer } from "./replay";
import type { MapPoint } from "./types";

/** Até quantos segundos entre dois registros o herói desliza de um ao outro. */
const INTERP_GAP = 2;
/** Células por segundo acima do passo mais rápido (550 de velocidade dá 4,3): mais que isso é pulo. */
const MAX_SPEED = 6;
/** Quantos segundos o rastro de quem está em foco mostra. */
export const TRAIL_SECONDS = 8;

/** O índice do último valor da lista (em ordem) que já passou em t; -1 se nenhum. */
function lastAt(times: readonly number[], t: number): number {
  return countUntil(times, t) - 1;
}

/** Morto no segundo t: dentro de um intervalo [morreu, renasceu). */
export function isDeadAt(p: ReplayPlayer, t: number): boolean {
  for (let i = 0; i < p.dead.length; i += 2) {
    const start = p.dead[i] ?? Infinity;
    if (start > t) return false;
    if (t < (p.dead[i + 1] ?? -Infinity)) return true;
  }
  return false;
}

/** Morreu no segundo a (o registro do lugar da morte) ou depois, até o segundo b. */
function diedBetween(p: ReplayPlayer, a: number, b: number): boolean {
  for (let i = 0; i < p.dead.length; i += 2) {
    const start = p.dead[i] ?? Infinity;
    if (start > b) return false;
    if (start >= a) return true;
  }
  return false;
}

const pointOf = (p: ReplayPlayer, i: number): MapPoint => ({ x: p.x[i] ?? 0, y: p.y[i] ?? 0 });

/** A posição do herói no segundo t; null morto (ou antes de qualquer registro). */
export function heroAt(p: ReplayPlayer, t: number): MapPoint | null {
  if (p.t.length === 0 || isDeadAt(p, t)) return null;
  const i = lastAt(p.t, t);
  if (i < 0) return pointOf(p, 0);
  const j = i + 1 < p.t.length ? i + 1 : -1;
  const ti = p.t[i] ?? 0;
  // Renasceu e ainda não andou: já está onde o próximo registro diz (a fonte, ou o mesmo lugar com a Aegis).
  if (diedBetween(p, ti, t)) return j >= 0 ? pointOf(p, j) : null;
  if (j < 0) return pointOf(p, i);
  const tj = p.t[j] ?? ti;
  const gap = tj - ti;
  const a = pointOf(p, i);
  const b = pointOf(p, j);
  if (gap <= 0 || gap > INTERP_GAP || Math.hypot(b.x - a.x, b.y - a.y) > MAX_SPEED * gap) return a;
  const k = Math.min(1, Math.max(0, (t - ti) / gap));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

export interface TrailPoint extends MapPoint {
  /** Quantos segundos atrás. */
  age: number;
}

/** O rastro dos últimos segundos, do mais antigo ao de agora; a morte e o pulo grande cortam o rastro. */
export function trailOf(p: ReplayPlayer, t: number, seconds = TRAIL_SECONDS): TrailPoint[] {
  const out: TrailPoint[] = [];
  // Antes do primeiro registro não há rastro: no pré-jogo o primeiro é ~-90 s, sem ele é o 0:00.
  const first = p.t[0] ?? 0;
  for (let age = seconds; age >= 0; age--) {
    const pos = t - age < first ? null : heroAt(p, t - age);
    const prev = out[out.length - 1];
    if (!pos || (prev && Math.hypot(pos.x - prev.x, pos.y - prev.y) > MAX_SPEED)) out.length = 0;
    if (pos) out.push({ ...pos, age });
  }
  return out;
}

/** O nível no segundo t; null sem o dado. */
export function levelAt(levels: readonly number[] | null, t: number): number | null {
  if (!levels || levels.length === 0) return null;
  return Math.max(1, countUntil(levels, t));
}
