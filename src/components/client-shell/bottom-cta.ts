// A regra só escolhe o que ocupa o canto. Não inicia fila nem controla a Steam.
export type BottomCta = "na_fila" | "buscar_partida" | "sem_cta";

export interface BottomCtaInput {
  inQueue: boolean;
  queuePaused: boolean;
  showLoja: boolean;
  /** Preserva o espaço da ação de compra da própria página da Loja. */
  hidePartyCta?: boolean;
}

export function bottomCta({ inQueue, queuePaused, showLoja, hidePartyCta }: BottomCtaInput): BottomCta {
  if (inQueue) return "na_fila";
  if (hidePartyCta && queuePaused && showLoja) return "sem_cta";
  return "buscar_partida";
}
