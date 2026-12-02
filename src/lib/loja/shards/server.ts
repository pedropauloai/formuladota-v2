// Leituras da loja de Shards no servidor (spec: docs/loja/shards.md): os pacotes (produto "shards", inativo de
// propósito para não aparecer na /loja, lido com a chave de serviço), o pedido que ainda espera pagamento e os
// pacotes de quem está logado com a régua do arrependimento. Quem chama já conferiu a sessão e a chave.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { StoreProduct } from "@/lib/loja/catalog";
import type { PaymentMethod } from "@/lib/loja/checkout-schema";
import { paraPacote, type Pacote } from "./pacotes";
import type { CompraDeShards } from "./devolucao";

export const SHARDS_PRODUCT_SLUG = "shards";

/** O Pix do pacote vence em 30 minutos: sem vaga a segurar, o prazo curto só evita QR velho na página. */
export const PIX_DO_PACOTE_MINUTOS = 30;

export interface CatalogoDeShards {
  productId: string;
  title: string;
  pacotes: Pacote[];
}

interface LinhaDaOpcao {
  id: string;
  slug: string;
  label: string;
  price_cents: number;
  shards: number | null;
  active: boolean;
  display_order: number;
}

/** Os pacotes à venda, na ordem do catálogo; null sem o produto ou sem pacote válido. */
export async function lerCatalogoDeShards(): Promise<CatalogoDeShards | null> {
  const { data, error } = await createServiceClient()
    .from("store_products")
    .select("id, title, store_product_variants (id, slug, label, price_cents, shards, active, display_order)")
    .eq("slug", SHARDS_PRODUCT_SLUG)
    .maybeSingle();
  if (error) throw new Error(`ler os pacotes de Shards falhou: ${error.message}`);
  if (!data) return null;
  const opcoes = (data.store_product_variants ?? []) as LinhaDaOpcao[];
  const pacotes = opcoes
    .filter((v) => v.active)
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((v) => paraPacote(v) ?? []);
  return pacotes.length ? { productId: data.id, title: data.title, pacotes } : null;
}

/** O produto no formato que a máquina de pedido da loja usa (openStoreOrder): digital, sem agenda nem vaga. */
export function produtoDaLoja(catalogo: CatalogoDeShards): StoreProduct {
  const menor = Math.min(...catalogo.pacotes.map((p) => p.precoCents));
  return {
    id: catalogo.productId,
    slug: SHARDS_PRODUCT_SLUG,
    kind: "digital",
    title: catalogo.title,
    summary: "",
    descriptionMd: "",
    deliveryMd: "",
    formFields: [],
    requiresLogin: true,
    mode: "digital",
    art: null,
    priceUnit: "",
    maxQuantity: 1,
    monthlyCapacity: null,
    mmrTiers: null,
    volume: null,
    bookingMode: "nenhum",
    sessionMinutes: null,
    sessionsPerOrder: 1,
    liveSeat: null,
    variants: catalogo.pacotes.map((p) => ({ id: p.id, slug: p.slug, label: p.label, priceCents: p.precoCents })),
    fromPriceCents: menor,
  };
}

export interface PedidoDeShardsPendente {
  id: string;
  pacoteId: string;
  method: PaymentMethod;
  shards: number;
  amountCents: number;
  email: string | null;
  pix: { copiaECola: string; qrDataUrl: string | null; expiresAt: string | null } | null;
}

/** O pacote que a pessoa pediu e ainda não pagou, criado nos últimos 30 minutos; null sem nenhum. */
export async function lerPedidoPendente(userId: string, isTest: boolean): Promise<PedidoDeShardsPendente | null> {
  const desde = new Date(Date.now() - PIX_DO_PACOTE_MINUTOS * 60_000).toISOString();
  const { data, error } = await createServiceClient()
    .from("store_orders")
    .select("id, variant_id, payment_method, shards, amount_cents, buyer_email, pix_copia_e_cola, pix_qr_base64, pix_expires_at")
    .eq("user_id", userId)
    .eq("is_test", isTest)
    .eq("status", "pendente")
    .not("shards", "is", null)
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`ler o pacote pendente falhou: ${error.message}`);
  if (!data || data.shards === null) return null;
  return {
    id: data.id,
    pacoteId: data.variant_id,
    method: data.payment_method === "cartao" ? "cartao" : "pix",
    shards: data.shards,
    amountCents: data.amount_cents,
    email: data.buyer_email ?? null,
    pix: data.pix_copia_e_cola
      ? { copiaECola: data.pix_copia_e_cola, qrDataUrl: data.pix_qr_base64 ? `data:image/png;base64,${data.pix_qr_base64}` : null, expiresAt: data.pix_expires_at }
      : null,
  };
}

/** Os outros pacotes ainda sem pagamento da pessoa: saem da página quando ela pede outro (pago depois, ainda credita). */
export async function pedidosPendentesAlem(userId: string, isTest: boolean, manter: string): Promise<string[]> {
  const { data, error } = await createServiceClient()
    .from("store_orders")
    .select("id")
    .eq("user_id", userId)
    .eq("is_test", isTest)
    .eq("status", "pendente")
    .not("shards", "is", null)
    .neq("id", manter);
  if (error) throw new Error(`ler pacotes pendentes falhou: ${error.message}`);
  return (data ?? []).map((o) => o.id);
}

/** Os pacotes da pessoa nos últimos 30 dias, com o menor saldo desde cada um (a régua do arrependimento). */
export async function lerComprasDeShards(userId: string, isTest: boolean): Promise<CompraDeShards[]> {
  const { data, error } = await createServiceClient().rpc("shards_compras_do_usuario", { p_user_id: userId, p_is_test: isTest });
  if (error) throw new Error(`ler os pacotes comprados falhou: ${error.message}`);
  return (data ?? []).map((c) => ({
    id: c.order_id,
    shards: c.shards,
    valorCents: c.valor_cents,
    status: c.status,
    pagoEm: c.pago_em,
    menorSaldoDesde: c.menor_saldo ?? null,
    devolucaoEmAndamento: c.devolucao_ativa === true,
  }));
}
