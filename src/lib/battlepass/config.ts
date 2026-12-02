// Battlepass FORMULADOTA: a assinatura do site (spec: docs/battlepass/spec.md). Preço e bônus moram só aqui: a tela,
// a cobrança e o cron leem desta configuração.
// Decisão do PPA em 02/12/2026: R$ 89,90 por mês ou R$ 899 por ano (o anual é 10 vezes o mensal, 2 meses grátis), com
// 1.500 Shards por mês de bônus. Antes: R$ 49,90 (02/12) e R$ 120 (19/11). Mudança de preço é decisão dele.

export const BATTLEPASS = {
  name: "Battlepass FORMULADOTA",
  /** Plano mensal: cartão que renova todo mês ou Pix de 30 dias. */
  priceCents: 8990,
  /** Plano anual: cartão que renova a cada 12 meses ou Pix de 1 ano. O teste trava em 10 vezes o mensal. */
  annualCents: 89900,
  /** Cada Pix mensal libera 30 dias; o cartão mensal renova todo mês. */
  periodDays: 30,
  /** Cada Pix anual libera 365 dias; o cartão anual renova a cada 12 meses. */
  annualDays: 365,
  /** Shards de bônus a cada período de 30 dias pago (o anual são 12 créditos). */
  bonusShards: 1500,
  /** Garantia: desistiu em até 7 dias do pagamento que começou a assinatura, o dinheiro volta (a cada assinatura nova, contract.ts). */
  guaranteeDays: 7,
  /** Folga do cartão autorizado: o Mercado Pago tenta de novo a cobrança recusada antes de pausar. */
  cardGraceDays: 3,
  /** O Pix vence em 24 h, como o da loja; a página confere sozinha enquanto está aberta. */
  pixMinutes: 24 * 60,
  /** Primeiro dia à venda em produção: o teste de 30 dias conta daqui (spec, "Teste de 30 dias"). */
  onSaleSince: "2026-11-19T03:00:00Z",
} as const;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** "R$ 89,90": o preço como aparece no aviso de venda (Intl separa com espaço inseparável; o aviso usa o comum). */
export function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
}
