// Abas principais do topbar, em lógica pura para o teste provar a regra das flags. Ordem do PPA (02/12/2026): Meta,
// Liga, Sala de voz (flag sala_voz), Partidas, Loja e Fila; Ranking, Times e Torneios só existem com a liga no ar (flag
// fila_competitiva). O Battlepass não é aba: é a placa dourada da direita (top-bar.tsx), mais forte que a navegação.

export type PrincipalTabKey =
  | "subirMmr"
  | "liga"
  | "fila"
  | "sala"
  | "partidas"
  | "meta"
  | "loja"
  | "ranking"
  | "times"
  | "torneios";

export interface PrincipalTabDef {
  href: string;
  key: PrincipalTabKey;
}

const PRINCIPAL_TAB_DEFS: readonly PrincipalTabDef[] = [
  { href: "/ranked-com-pro", key: "subirMmr" },
  { href: "/meta", key: "meta" },
  { href: "/liga", key: "liga" },
  { href: "/sala", key: "sala" },
  { href: "/partidas", key: "partidas" },
  { href: "/loja", key: "loja" },
  { href: "/fila", key: "fila" },
  { href: "/ranking", key: "ranking" },
  { href: "/times", key: "times" },
  { href: "/torneios", key: "torneios" },
];

/** As abas que só existem com a liga ligada. */
export const LIGA_TABS: ReadonlySet<PrincipalTabKey> = new Set(["ranking", "times", "torneios"]);

export interface TopBarTabFlags {
  /** Flag ranked_com_pro: aba "Subir MMR". */
  showRankedComPro: boolean;
  /** Flag loja: abas "Fila" e "Loja" (sem a loja não há fila da party). */
  showLoja: boolean;
  /** Flag fila_competitiva (a liga): abas "Ranking", "Times" e "Torneios". */
  showLiga: boolean;
  /** Flag sala_voz: aba da sala de voz pública da live (/sala). */
  showSala: boolean;
}

// Flags autoritativas: desligada, a aba some para todos. Não existe parâmetro de admin de propósito.
export function principalTabDefs(flags: TopBarTabFlags): PrincipalTabDef[] {
  return PRINCIPAL_TAB_DEFS.filter((def) => {
    if (def.key === "subirMmr") return flags.showRankedComPro;
    if (def.key === "fila" || def.key === "loja") return flags.showLoja;
    if (def.key === "sala") return flags.showSala;
    if (LIGA_TABS.has(def.key)) return flags.showLiga;
    return true;
  });
}
