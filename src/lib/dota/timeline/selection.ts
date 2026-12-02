// Os heróis escolhidos nas fotos da aba Gráficos: clicar liga e desliga, quantos o jogador quiser (pedido do PPA,
// 01/12/2026). O primeiro é o foco (preço das mortes no gráfico) e, com dois, o segundo vira a comparação do cartão.

export function nextSelection(current: readonly number[], player: number): number[] {
  return current.includes(player) ? current.filter((p) => p !== player) : [...current, player];
}

/** O detalhe por herói (faixa de eventos e box) vale para os dois primeiros escolhidos: mais que isso não cabe sem rolar. */
export const DETAIL_LIMIT = 2;
