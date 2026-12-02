// Arrependimento do pacote de Shards (spec: docs/loja/shards.md, "a regra do não gasto"). Regra pura: um pacote
// volta inteiro, uma vez, em até 7 dias do pagamento, se o saldo de Shards nunca ficou abaixo dos Shards dele
// desde que ele entrou. A tela decide o botão por aqui; o banco confere a mesma regra antes de debitar
// (shards_devolver_pacote, migration 224).

/** 7 dias corridos depois do pagamento (art. 49 do Código de Defesa do Consumidor). */
export const PRAZO_DE_ARREPENDIMENTO_MS = 7 * 24 * 60 * 60 * 1000;

export interface CompraDeShards {
  id: string;
  shards: number;
  valorCents: number;
  /** Status do pedido da loja. */
  status: string;
  pagoEm: string | null;
  /** O menor saldo de Shards desde a linha do pacote no extrato (inclusive); null sem a linha. */
  menorSaldoDesde: number | null;
  /** Os Shards já foram segurados e o estorno ainda não terminou. */
  devolucaoEmAndamento: boolean;
}

export type MotivoSemDevolucao = "devolvido" | "andamento" | "status" | "prazo" | "gasto";

export type AvaliacaoDaDevolucao = { pode: true; ate: Date } | { pode: false; motivo: MotivoSemDevolucao };

export function prazoDaDevolucao(pagoEm: string): Date {
  return new Date(Date.parse(pagoEm) + PRAZO_DE_ARREPENDIMENTO_MS);
}

export function avaliarDevolucao(compra: CompraDeShards, agora: Date): AvaliacaoDaDevolucao {
  if (compra.status === "reembolsado") return { pode: false, motivo: "devolvido" };
  if (compra.devolucaoEmAndamento) return { pode: false, motivo: "andamento" };
  if (compra.status !== "pago" || !compra.pagoEm) return { pode: false, motivo: "status" };
  const ate = prazoDaDevolucao(compra.pagoEm);
  if (agora.getTime() > ate.getTime()) return { pode: false, motivo: "prazo" };
  if (compra.menorSaldoDesde === null || compra.menorSaldoDesde < compra.shards) return { pode: false, motivo: "gasto" };
  return { pode: true, ate };
}

/** O menor saldo depois de cada linha, da linha da compra em diante, somando o extrato na ordem de entrada. */
export function menorSaldoDesde(linhas: ReadonlyArray<{ id: number; shards: number }>, idDaCompra: number): number | null {
  const ordenadas = [...linhas].sort((a, b) => a.id - b.id);
  let saldo = 0;
  let menor: number | null = null;
  for (const linha of ordenadas) {
    saldo += linha.shards;
    if (linha.id >= idDaCompra && (menor === null || saldo < menor)) menor = saldo;
  }
  return ordenadas.some((l) => l.id === idDaCompra) ? menor : null;
}
