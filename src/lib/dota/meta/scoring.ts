// Nota do meta do FORMULADOTA: vitória ajustada à amostra mais o peso da escolha, com letra por corte
// do recorte por função e período. Lógica pura; a fórmula está escrita na tela.

/** Média bayesiana: soma 300 partidas na média da função, e quem tem 300 partidas fica no meio do caminho. */
export const PRIOR_MATCHES = 300;
/** A escolha soma 1 ponto à nota a cada 10% das partidas. */
export const PICK_POINTS_PER_PERCENT = 0.1;

export const TIER_MIN_MATCHES = 500;
export const TIER_S_MIN_SCORE = 52.5;
export const TIER_MIN_HEROES = 20;

export type MetaLetter = "S" | "A" | "B" | "C" | "D" | "F";
export const LETTERS: readonly MetaLetter[] = ["S", "A", "B", "C", "D", "F"];

export type LetterCuts = ReadonlyArray<readonly [MetaLetter, number]>;

/** Referência fixa enquanto o recorte ainda não tem variedade suficiente. */
export const LETTER_CUTS: LetterCuts = [
  ["S", 55],
  ["A", 53],
  ["B", 51.5],
  ["C", 50],
  ["D", 48.5],
];

/** Partidas em que o herói aparece, em % das partidas da função (ou do período, em "Todas"). */
export function pickRate(heroMatches: number, contextMatches: number): number {
  return contextMatches > 0 ? (heroMatches / contextMatches) * 100 : 0;
}

export function winRate(wins: number, matches: number): number {
  return matches > 0 ? (wins / matches) * 100 : 0;
}

/** Vitória puxada para a média até a amostra crescer: (vitórias + 300 × média) ÷ (partidas + 300). */
export function adjustedWinRate(wins: number, matches: number, meanPct: number, prior = PRIOR_MATCHES): number {
  const mean = meanPct / 100;
  return ((wins + prior * mean) / (matches + prior)) * 100;
}

/** Nota = vitória ajustada + escolha ÷ 10. */
export function metaScore(adjustedWinRatePct: number, pickPct: number): number {
  return adjustedWinRatePct + pickPct * PICK_POINTS_PER_PERCENT;
}

/** Grades relativas no recorte inteiro, nunca só nos resultados da busca ou do filtro de volume.
 * Os cortes correspondem aos percentis 90, 75, 55, 35 e 15. Heróis empatados recebem a mesma letra.
 */
export function cohortLetterCuts(rows: ReadonlyArray<{ score: number; matches: number }>): LetterCuts | null {
  const scores = rows
    .filter((row) => row.matches >= TIER_MIN_MATCHES && Number.isFinite(row.score))
    .map((row) => row.score)
    .sort((a, b) => a - b);
  if (scores.length < TIER_MIN_HEROES) return null;
  const indexes = [0.90, 0.75, 0.55, 0.35, 0.15].map((p) => Math.min(scores.length - 1, Math.floor(p * scores.length)));
  const floors = indexes.map((index) => scores[index]!);
  // Cortes sobrepostos confundiriam a legenda e poderiam dar S a uma base toda empatada.
  if (new Set(floors).size !== floors.length) return null;
  return LETTER_CUTS.map(([letter], i) => [letter, i === 0 ? Math.max(TIER_S_MIN_SCORE, floors[i]!) : floors[i]!] as const);
}

export function letterFor(score: number, cuts: LetterCuts = LETTER_CUTS): MetaLetter {
  for (const [letter, min] of cuts) {
    if (score >= min) return letter;
  }
  return "F";
}

/** Nota mínima da letra (F não tem piso). */
export function letterFloor(letter: MetaLetter, cuts: LetterCuts = LETTER_CUTS): number | null {
  return cuts.find(([l]) => l === letter)?.[1] ?? null;
}
