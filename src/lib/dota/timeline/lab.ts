// As três versões da linha do tempo em teste, que só o admin vê pela aba Gráficos com ?linha=a, b ou c.

export const LAB_VARIANTS = ["a", "b", "c"] as const;

export type LabVariant = (typeof LAB_VARIANTS)[number];

/** O valor de ?linha na URL; null para qualquer outra coisa. */
export function parseLabVariant(value: string | string[] | undefined): LabVariant | null {
  const v = Array.isArray(value) ? value[0] : value;
  return LAB_VARIANTS.find((x) => x === v?.toLowerCase()) ?? null;
}

/** O que a página faz com a aba Gráficos: quem não é admin vê a de sempre, sem barra nem parâmetro. */
export interface TimelineLab {
  admin: boolean;
  variant: LabVariant | null;
}

export const NO_LAB: TimelineLab = { admin: false, variant: null };
