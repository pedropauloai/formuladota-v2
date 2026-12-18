// Projeção da amostra confirmada do patch. Nunca completa com a tabela Imortal geral.
import { HIGH_MMR_MIN_HERO, highMmrSummary, type HighMmrPosition } from "./high-mmr";
import { adjustedWinRate, letterFor, metaScore, pickRate, winRate } from "./scoring";

export function rankHighMmrPatch(sample: unknown, patch: string, position: HighMmrPosition | "all") {
  const parsed = highMmrSummary.safeParse(sample);
  if (!parsed.success || parsed.data.patch !== patch || !patch) return null;
  const { total, withPositions, rows, byPosition } = parsed.data;
  if (withPositions !== undefined && withPositions > total) return null;
  const games = position === "all" ? total : withPositions;
  const selected = position === "all" ? rows : byPosition?.[position - 1];
  if (games === undefined || !selected) return null;
  const unique = new Set<number>();
  let picks = 0;
  let wins = 0;
  for (const row of selected) {
    if (unique.has(row.id) || row.wins > row.picks || row.picks > games) return null;
    unique.add(row.id);
    picks += row.picks;
    wins += row.wins;
  }
  // Cada partida ranqueada tem 10 seleções distintas, ou duas na função.
  if (picks !== games * (position === "all" ? 10 : 2)) return null;
  if (position === "all" && wins !== games * 5) return null;
  const mean = picks ? winRate(wins, picks) : 50;
  const ranked = selected.map(row => {
    const adjusted = adjustedWinRate(row.wins, row.picks, mean);
    const pick = pickRate(row.picks, games);
    const score = metaScore(adjusted, pick);
    return { ...row, pick, adjusted, score, letter: row.picks >= HIGH_MMR_MIN_HERO ? letterFor(score) : null };
  }).sort((a,b) => b.score-a.score || b.picks-a.picks || a.id-b.id);
  return { games, mean, rows: ranked, top: ranked.slice(0,5) };
}
