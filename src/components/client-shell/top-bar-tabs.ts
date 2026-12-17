// Partidas e Ranking são públicos. Times e Torneios têm uma chave própria na Liga.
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
  { href: "/ranking", key: "ranking" },
  { href: "/loja", key: "loja" },
  { href: "/fila", key: "fila" },
  { href: "/times", key: "times" },
  { href: "/torneios", key: "torneios" },
];

/** Abas da Liga que só aparecem quando o admin libera as duas. */
export const LIGA_TABS: ReadonlySet<PrincipalTabKey> = new Set(["times", "torneios"]);

export interface TopBarTabFlags {
  /** Flag ranked_com_pro: aba "Subir MMR". */
  showRankedComPro: boolean;
  /** Flag loja: abas "Fila" e "Loja" (sem a loja não há fila da party). */
  showLoja: boolean;
  /** Flag fila_competitiva: a Liga precisa estar disponível para abrir suas abas. */
  showLiga: boolean;
  /** Flag times_torneios_nav: visibilidade das abas Times e Torneios. */
  showTimesTorneios: boolean;
  /** Flag sala_voz: aba da sala de voz pública da live (/sala). */
  showSala: boolean;
}

// Flags autoritativas: desligada, a aba some para todos. Não existe parâmetro de admin de propósito.
export function principalTabDefs(flags: TopBarTabFlags): PrincipalTabDef[] {
  return PRINCIPAL_TAB_DEFS.filter((def) => {
    if (def.key === "subirMmr") return flags.showRankedComPro;
    if (def.key === "fila" || def.key === "loja") return flags.showLoja;
    if (def.key === "sala") return flags.showSala;
    if (LIGA_TABS.has(def.key)) return flags.showLiga && flags.showTimesTorneios;
    return true;
  });
}
