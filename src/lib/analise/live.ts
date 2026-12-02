// A análise na live, benefício do Battlepass (spec: docs/battlepass/analise.md, seção "Análise na live"): uma por
// janela de 30 dias do período pago (o mensal tem uma; o anual, 12, a última com o resto do ano), só a partir do 8º
// dia de cada assinatura nova (a garantia de 7 dias dela acabou) e nenhum pedido novo enquanto houver um na fila. A
// recusa devolve o direito. Regra pura, a mesma do banco (analise_live_janela_de e analise_live_janela, migration 280,
// e analise_live_pedir, migration 310): a tela decide o botão por aqui e o banco garante.

const DIA_MS = 86_400_000;

export const ANALISE_LIVE = {
  /** Tamanho da janela: uma análise a cada 30 dias pagos, a mesma conta do bônus de Shards do anual. */
  janelaDias: 30,
  /** A linha que a pessoa escreve e o motivo da recusa: uma linha curta. */
  linhaMax: 140,
  /** O link do momento no VOD da live. */
  vodMax: 500,
} as const;

const JANELA_MS = ANALISE_LIVE.janelaDias * DIA_MS;

export interface Periodo {
  inicio: string;
  fim: string;
}

export interface Janela extends Periodo {
  /** De 1 a `total`. */
  indice: number;
  /** Janelas do período: 1 no mensal, 12 no anual. */
  total: number;
}

export interface PagamentoLike {
  status: string;
  periodStart: string | null;
  periodEnd: string | null;
}

export interface AssinaturaLike {
  status: string;
  startedAt: string | null;
  nextPaymentDate: string | null;
}

export type StatusPedido = "na_fila" | "analisada" | "recusada";

export interface PedidoLike {
  status: StatusPedido;
  /** O começo da janela em que o pedido nasceu (gravado pelo banco). */
  periodoInicio: string;
}

export type Bloqueio = "sem_battlepass" | "carencia" | "pedido_aberto" | "periodo_usado";

export interface Situacao {
  pode: boolean;
  bloqueio: Bloqueio | null;
  janela: Janela | null;
  /** Na carência: quando o direito começa (o 8º dia da assinatura nova, benefitsStartAt). */
  liberaEm?: string;
}

const iso = (ms: number): string => new Date(ms).toISOString();

/**
 * O período pago que vale agora: o pagamento pago mais recente que já começou (o Pix pago adiantado só vale quando o
 * período dele chega). Sem pagamento, a própria assinatura, do começo até a data do fim (o Battlepass criado à mão).
 */
export function periodoPago(pagamentos: readonly PagamentoLike[], assinaturas: readonly AssinaturaLike[], agora: Date): Periodo | null {
  const t = agora.getTime();
  const pagos = pagamentos
    .filter((p) => p.status === "pago" && p.periodStart && p.periodEnd)
    .map((p) => ({ inicio: Date.parse(p.periodStart as string), fim: Date.parse(p.periodEnd as string) }))
    .filter((p) => p.inicio <= t && p.fim > p.inicio)
    .sort((a, b) => b.inicio - a.inicio);
  const pago = pagos[0];
  if (pago) return { inicio: iso(pago.inicio), fim: iso(pago.fim) };
  const assinatura = assinaturas
    .filter((s) => (s.status === "authorized" || s.status === "cancelled") && s.nextPaymentDate)
    .sort((a, b) => Date.parse(b.nextPaymentDate as string) - Date.parse(a.nextPaymentDate as string))[0];
  if (!assinatura?.nextPaymentDate) return null;
  const fim = Date.parse(assinatura.nextPaymentDate);
  const inicio = assinatura.startedAt ? Date.parse(assinatura.startedAt) : fim - JANELA_MS;
  return fim > inicio ? { inicio: iso(inicio), fim: iso(fim) } : null;
}

/** A janela de 30 dias do período em que `agora` cai; depois do fim (a folga do cartão), a última. */
export function janelaDoPeriodo(periodo: Periodo, agora: Date): Janela {
  const inicio = Date.parse(periodo.inicio);
  const fim = Date.parse(periodo.fim);
  const total = Math.max(1, Math.floor((fim - inicio) / JANELA_MS));
  const k = Math.min(Math.max(Math.floor((agora.getTime() - inicio) / JANELA_MS), 0), total - 1);
  return {
    inicio: iso(inicio + k * JANELA_MS),
    fim: iso(k === total - 1 ? fim : inicio + (k + 1) * JANELA_MS),
    indice: k + 1,
    total,
  };
}

/** O banco grava microssegundos; a janela calculada aqui tem milissegundos. */
const mesmoInstante = (a: string, b: string): boolean => Math.abs(Date.parse(a) - Date.parse(b)) < 1;

/**
 * Pode pedir agora? A ordem é a do banco: Battlepass, a carência da assinatura nova (`liberaEm`, de benefitsStartAt),
 * pedido na fila, janela já usada.
 */
export function situacaoDoPedido({
  ativo,
  janela,
  pedidos,
  liberaEm = null,
}: {
  ativo: boolean;
  janela: Janela | null;
  pedidos: readonly PedidoLike[];
  liberaEm?: string | null;
}): Situacao {
  if (!ativo || !janela) return { pode: false, bloqueio: "sem_battlepass", janela };
  if (liberaEm) return { pode: false, bloqueio: "carencia", janela, liberaEm };
  if (pedidos.some((p) => p.status === "na_fila")) return { pode: false, bloqueio: "pedido_aberto", janela };
  if (pedidos.some((p) => p.status === "analisada" && mesmoInstante(p.periodoInicio, janela.inicio))) {
    return { pode: false, bloqueio: "periodo_usado", janela };
  }
  return { pode: true, bloqueio: null, janela };
}

/** A linha do pedido (ou o motivo da recusa) numa linha só; vazia vira nada. */
export function normalizarLinha(texto: string | null | undefined): string | null {
  const limpa = (texto ?? "").replace(/\s+/g, " ").trim();
  return limpa === "" ? null : limpa;
}

/** O link do VOD que a pessoa vai abrir: https, sem espaço e curto. A mesma regra da coluna no banco. */
export function vodValido(url: string): boolean {
  return url.length <= ANALISE_LIVE.vodMax && /^https:\/\/\S+$/i.test(url);
}
