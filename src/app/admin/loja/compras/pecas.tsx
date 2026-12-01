"use client";

// Peças da auditoria de compras: data, dinheiro, status do pedido com a cor da função (verde pago, âmbar
// esperando, apagado o que não virou venda) e o código do pagamento no Mercado Pago, que copia num clique;
// no Pix que chegou fora da loja, no lugar do código, de onde ele veio.

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { STATUS_ROTULO, type PedidoAuditoria, type StatusPedido } from "@/lib/admin/compras/modelo";
import { PIX_FORA, paymentMethodLabel } from "@/lib/loja/pix-fora";
import { cn } from "@/lib/utils";

const DATA_HORA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const DATA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const quando = (iso: string | null) => (iso ? DATA_HORA.format(new Date(iso)) : "-");
export const dia = (iso: string | null) => (iso ? DATA.format(new Date(iso)) : "-");
export const reais = (cents: number) => BRL.format(cents / 100).replace(/\s/g, " ");
export const metodo = (m: string) => paymentMethodLabel(m);

const TOM: Record<StatusPedido, string> = {
  pago: "text-play-primary",
  pendente: "text-warning",
  em_revisao: "text-warning",
  reembolsado: "text-warning",
  expirado: "text-text-faded",
  cancelado: "text-text-faded",
};

export function Status({ status }: { status: StatusPedido }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", TOM[status])} data-compra-status={status}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {STATUS_ROTULO[status]}
    </span>
  );
}

export function CodigoMp({ codigo }: { codigo: string | null }) {
  const [copiado, setCopiado] = useState(false);
  if (!codigo) return <span className="text-text-faded">-</span>;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <button
      type="button"
      onClick={copiar}
      title="Copiar o código do pagamento no Mercado Pago"
      className="inline-flex items-center gap-1.5 rounded-sm text-sm tabular-nums text-text-muted transition-colors hover:text-text-display focus-visible:outline-2 focus-visible:outline-play-primary"
    >
      {codigo}
      {copiado ? <Check size={13} aria-hidden="true" className="text-play-primary" /> : <Copy size={13} aria-hidden="true" />}
    </button>
  );
}

/** Onde achar o pagamento: o código no Mercado Pago ou, no Pix fora da loja, de onde ele veio. */
export function Pagamento({ pedido }: { pedido: Pick<PedidoAuditoria, "metodo" | "mp_id" | "pixFora"> }) {
  if (pedido.metodo !== PIX_FORA) return <CodigoMp codigo={pedido.mp_id} />;
  return (
    <span className="text-sm text-text-muted" data-compra-pix-fora={pedido.pixFora?.origem ?? "sem-origem"}>
      {paymentMethodLabel(pedido.metodo, pedido.pixFora?.origem)}
    </span>
  );
}
