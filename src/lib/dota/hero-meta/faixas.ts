// Faixas de medalha do /meta: a lista e a ficha do herói mostram o meta de uma faixa por vez. Lógica pura.
// A vitória por dia da STRATZ aceita cada medalha; a build, só os pares de medalha que ela já junta.

export const FAIXAS = ["imm", "di", "la", "ca", "hg"] as const;
export type Faixa = (typeof FAIXAS)[number];

/** Par de medalhas em que a STRATZ separa a build (o Imortal sozinho não existe ali). */
export type BuildPair = Exclude<Faixa, "imm">;
export const BUILD_PAIRS: readonly BuildPair[] = ["di", "la", "ca", "hg"];

/** O visitante vê o Imortal, o /meta de antes da faixa. */
export const DEFAULT_FAIXA: Faixa = "imm";

/** O topo que a STRATZ separa: a build do topo da ficha é a deste par, em qualquer faixa escolhida. */
export const TOP_PAIR: BuildPair = "di";

export function isTopPair(pair: BuildPair): boolean {
  return pair === TOP_PAIR;
}

/** As medalhas oficiais (os arquivos em public/icons/dota-ranks) de cada faixa, da menor para a maior. */
export type MedalName = "herald" | "guardian" | "crusader" | "archon" | "legend" | "ancient" | "divine" | "immortal";

const FAIXA_MEDALS: Record<Faixa, readonly MedalName[]> = {
  imm: ["immortal"],
  di: ["divine", "immortal"],
  la: ["legend", "ancient"],
  ca: ["crusader", "archon"],
  hg: ["herald", "guardian"],
};

export function faixaMedals(faixa: Faixa): readonly MedalName[] {
  return FAIXA_MEDALS[faixa];
}

const STRATZ_BRACKETS: Record<Faixa, readonly string[]> = {
  imm: ["IMMORTAL"],
  di: ["DIVINE", "IMMORTAL"],
  la: ["LEGEND", "ANCIENT"],
  ca: ["CRUSADER", "ARCHON"],
  hg: ["HERALD", "GUARDIAN"],
};

const STRATZ_PAIRS: Record<BuildPair, string> = {
  di: "DIVINE_IMMORTAL",
  la: "LEGEND_ANCIENT",
  ca: "CRUSADER_ARCHON",
  hg: "HERALD_GUARDIAN",
};

export function isFaixa(value: unknown): value is Faixa {
  return typeof value === "string" && (FAIXAS as readonly string[]).includes(value);
}

export function buildPairOf(faixa: Faixa): BuildPair {
  return faixa === "imm" ? "di" : faixa;
}

/** As medalhas da faixa no enum RankBracket da STRATZ (winDay). */
export function stratzBrackets(faixa: Faixa): readonly string[] {
  return STRATZ_BRACKETS[faixa];
}

/** O par no enum RankBracketBasicEnum da STRATZ (build, confrontos, rota). */
export function stratzPair(pair: BuildPair): string {
  return STRATZ_PAIRS[pair];
}

/** rank_tier da Valve (dezena = medalha de 1 a 8) para a faixa; sem medalha, null. */
export function faixaFromRankTier(rankTier: number | null | undefined): Faixa | null {
  if (rankTier == null) return null;
  const medal = Math.floor(rankTier / 10);
  if (medal >= 8) return "imm";
  if (medal === 7) return "di";
  if (medal >= 5) return "la";
  if (medal >= 3) return "ca";
  if (medal >= 1) return "hg";
  return null;
}
