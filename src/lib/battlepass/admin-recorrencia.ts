import type { AdminPaymentRow, AdminSubscriptionRow } from "./admin-view";
import { isPlano, type Plano } from "./plano";

export const META_BATTLEPASS_CENTS = 100_000;
export type AssinaturaRecorrencia = Pick<AdminSubscriptionRow, "id" | "user_id" | "status" | "provider" | "tier" | "next_payment_date" | "cancelled_at" | "is_test">;
export type PagamentoRecorrencia = Pick<AdminPaymentRow, "subscription_id" | "user_id" | "status" | "plano" | "paid_amount_cents" | "paid_at" | "refund_requested_at" | "period_start" | "period_end" | "is_test">;

type Snapshot =
  | { estado: "indisponivel" }
  | { estado: "confirmado"; mrrCents: number; pagantes: number; mensal: number; anual: number };

const time = (iso: string | null) => (iso ? Date.parse(iso) : Number.NaN);

export function medirRecorrencia(
  assinaturas: readonly AssinaturaRecorrencia[],
  pagamentos: readonly PagamentoRecorrencia[],
  contagem: { assinaturas: number | null; pagamentos: number | null },
  agora: Date
): Snapshot {
  const indisponivel = { estado: "indisponivel" } as const;
  const now = agora.getTime();
  if (!Number.isFinite(now) || contagem.assinaturas !== assinaturas.length || contagem.pagamentos !== pagamentos.length) return indisponivel;

  const vigentes = new Map(assinaturas.filter((s) => (
    !s.is_test && s.tier === "battlepass" && ["mp", "pix"].includes(s.provider) &&
    (s.status === "authorized" || s.status === "cancelled") && time(s.next_payment_date) > now &&
    !(s.status === "cancelled" && time(s.next_payment_date) <= time(s.cancelled_at))
  )).map((s) => [s.id, s.user_id]));

  const porPessoa = new Map<string, { at: number; cents: number; plano: Plano; conflito: boolean }>();
  for (const p of pagamentos) {
    if (p.is_test || p.status !== "pago" || p.refund_requested_at || vigentes.get(p.subscription_id) !== p.user_id) continue;
    const at = time(p.paid_at);
    const start = time(p.period_start);
    const end = time(p.period_end);
    if (at > now || start > now || end <= now) continue;
    // Não use o preço da tabela para completar um pagamento de valor desconhecido.
    if (!Number.isFinite(at) || !Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
        !isPlano(p.plano) || p.paid_amount_cents === null || p.paid_amount_cents <= 0 || !Number.isSafeInteger(p.paid_amount_cents)) return indisponivel;
    const anterior = porPessoa.get(p.user_id);
    // Um empate só torna a leitura ambígua se for no pagamento mais recente.
    if (!anterior || at > anterior.at) {
      porPessoa.set(p.user_id, { at, cents: p.paid_amount_cents, plano: p.plano, conflito: false });
    } else if (anterior.at === at && (anterior.cents !== p.paid_amount_cents || anterior.plano !== p.plano)) {
      anterior.conflito = true;
    }
  }

  let mensalCents = 0;
  let anualCents = 0;
  let mensal = 0;
  let anual = 0;
  for (const p of porPessoa.values()) {
    if (p.conflito) return indisponivel;
    if (p.plano === "anual") { anualCents += p.cents; anual++; }
    else { mensalCents += p.cents; mensal++; }
  }
  return { estado: "confirmado", mrrCents: Math.round(mensalCents + anualCents / 12), pagantes: porPessoa.size, mensal, anual };
}
