// Compra de um pacote de Shards: o pedido segue a máquina da loja (pedido, Pix na página ou cartão no formulário
// do Mercado Pago, webhook e conciliação), e o gatilho do pedido pago credita os Shards uma vez (migration 224).
// Nada digitado: o nome público e o e-mail vêm do login com o Discord.

import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap } from "@/lib/queries/identities";
import { isTestMode } from "@/lib/mercadopago";
import { openStoreOrder, type PricedOrder } from "@/lib/loja/orders";
import { cancelUnpaidOrder } from "@/lib/loja/cancel-order";
import type { Origin } from "@/lib/loja/attribution";
import type { PaymentMethod } from "@/lib/loja/checkout-schema";
import { PIX_DO_PACOTE_MINUTOS, lerCatalogoDeShards, lerPedidoPendente, pedidosPendentesAlem, produtoDaLoja } from "./server";

export type ComprarPacoteErro = "pacote" | "email" | "pagamento";

export type ComprarPacoteResult = { ok: true; orderId: string; method: PaymentMethod } | { ok: false; error: ComprarPacoteErro };

export interface ComprarPacoteArgs {
  userId: string;
  email: string | null | undefined;
  pacoteId: string;
  method: PaymentMethod;
  origin: Origin | null;
}

/** O pedido guarda de 2 a 120 caracteres de nome. */
async function nomePublico(userId: string): Promise<string> {
  const identity = (await getIdentityMap(await createClient(), [userId])).get(userId);
  const nome = (identity?.name || "Jogador FORMULADOTA").trim().slice(0, 120);
  return nome.length >= 2 ? nome : "Jogador FORMULADOTA";
}

export async function comprarPacote(args: ComprarPacoteArgs): Promise<ComprarPacoteResult> {
  const catalogo = await lerCatalogoDeShards();
  const pacote = catalogo?.pacotes.find((p) => p.id === args.pacoteId);
  if (!catalogo || !pacote) return { ok: false, error: "pacote" };
  if (!args.email) return { ok: false, error: "email" };
  // Tocar de novo no mesmo pacote e no mesmo meio devolve o pedido aberto, sem gerar outro Pix.
  const pendente = await lerPedidoPendente(args.userId, isTestMode());
  if (pendente && pendente.pacoteId === pacote.id && pendente.method === args.method && (pendente.pix || pendente.method === "cartao")) {
    return { ok: true, orderId: pendente.id, method: pendente.method };
  }
  const order: PricedOrder = {
    product: produtoDaLoja(catalogo),
    variant: { id: pacote.id, slug: pacote.slug, label: pacote.label, priceCents: pacote.precoCents },
    amountCents: pacote.precoCents,
    quantity: 1,
    label: pacote.label,
    method: args.method,
    buyer: { name: await nomePublico(args.userId), email: args.email, whatsapp: null },
    // O rótulo da opção já diz o pacote ("2.750 Shards"): o aviso de venda não precisa de mais nada.
    details: {},
    paymentMinutes: PIX_DO_PACOTE_MINUTOS,
    shards: pacote.shards,
  };
  const result = await openStoreOrder(order, { userId: args.userId, origin: args.origin, returnPath: () => "/planos" }, null);
  if (!result.ok) return { ok: false, error: "pagamento" };
  // O pedido de outro pacote que ficou para trás sai da página; se ele for pago mesmo assim, ainda credita.
  for (const antigo of await pedidosPendentesAlem(args.userId, isTestMode(), result.orderId)) await cancelUnpaidOrder(antigo);
  return { ok: true, orderId: result.orderId, method: args.method };
}
