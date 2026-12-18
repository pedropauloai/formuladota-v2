import { HIGH_MMR_MIN_HERO, type HighMmrPosition } from "./high-mmr";
import { rankHighMmrPatch } from "./high-mmr-ranking";
import { winRate } from "./scoring";
import { SINGLE_ROLES, type HeroInfo, type MetaHeroRow, type MetaRole } from "./view";

type Slice = { rows: MetaHeroRow[]; games: number; mean: number };

export function buildHighMmrPageData(sample: unknown, patch: string, heroes: Map<number, HeroInfo>, role: MetaRole) {
  const slice = (position: HighMmrPosition | "all"): Slice | null => {
    const rank = rankHighMmrPatch(sample, patch, position);
    if (!rank) return null;
    const rows = rank.rows.flatMap((row): MetaHeroRow[] => {
      const hero = heroes.get(row.id);
      if (!hero) return [];
      return [{
        ...hero, matches: row.picks, winRate: winRate(row.wins, row.picks), adjustedWinRate: row.adjusted,
        pick: row.pick, score: row.score, letter: row.letter, belowMin: row.picks < HIGH_MMR_MIN_HERO,
        delta: null, trend: [],
      }];
    });
    // A linha de amostra pequena da tabela e o Top 5 precisam concordar com a mesma ordem.
    rows.sort((a, b) => Number(a.belowMin) - Number(b.belowMin));
    return { rows, games: rank.games, mean: rank.mean };
  };
  const all = slice("all");
  if (!all) return null;
  const roles = Object.fromEntries(SINGLE_ROLES.map((key) => [key, slice(Number(key) as HighMmrPosition)])) as Record<(typeof SINGLE_ROLES)[number], Slice | null>;
  return { patch, all, roles, selected: role === "all" ? all : roles[role] };
}
