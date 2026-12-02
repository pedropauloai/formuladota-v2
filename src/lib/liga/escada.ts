// A escala de medalhas do MMR da liga, como a /liga mostra: as 8 medalhas com a faixa de MMR de cada uma. Espelha
// as faixas de src/lib/mmr.ts (a escala oficial do Dota, Imortal a partir de 5.620); o teste confere uma contra a outra.

import type { DotaRank } from "@/components/ui/dota-rank-medal";

export interface DegrauDaEscada {
  rank: DotaRank;
  de: number;
  /** null no Imortal: acima dele o que vale é a posição. */
  ate: number | null;
}

export const ESCADA_DE_MEDALHAS: readonly DegrauDaEscada[] = [
  { rank: "herald", de: 0, ate: 769 },
  { rank: "guardian", de: 770, ate: 1539 },
  { rank: "crusader", de: 1540, ate: 2309 },
  { rank: "archon", de: 2310, ate: 3079 },
  { rank: "legend", de: 3080, ate: 3849 },
  { rank: "ancient", de: 3850, ate: 4619 },
  { rank: "divine", de: 4620, ate: 5619 },
  { rank: "immortal", de: 5620, ate: null },
];
