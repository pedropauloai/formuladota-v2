// As abas do placar pós-jogo, na ordem da barra. O id é estável (não muda com o idioma).

export const MATCH_TABS = [
  "overview",
  "mmr",
  "performance",
  "graphs",
  "builds",
  "combat",
  "maps",
  "presence",
  "teamfights",
  "objectives",
  "draft",
  "benchmarks",
] as const;

export type MatchTabId = (typeof MATCH_TABS)[number] | "replay";
