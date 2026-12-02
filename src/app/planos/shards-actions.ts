"use server";

// Ações da loja de Shards na /planos (spec: docs/loja/shards.md): comprar um pacote, conferir o pagamento, trocar
// Shards por partida ou cosmético e desistir de um pacote. Todas conferem a chave loja_shards (autoritativa) e a
// sessão; o preço, o saldo e a regra vêm sempre do banco. O cartão é cobrado pela ação da loja (pagarComCartao).

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ORIGIN_COOKIE, parseOrigin } from "@/lib/loja/attribution";
import { allowRequest, clientIp } from "@/lib/loja/rate-limit";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/loja/checkout-schema";
import { reconcileStoreOrder } from "@/lib/loja/order-payments";
import { lerMeuProgresso } from "@/lib/progresso/server";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { comprarPacote, type ComprarPacoteErro } from "@/lib/loja/shards/compra";
import { trocarPorCosmetico, trocarPorPartida, type TrocaResult } from "@/lib/loja/shards/troca";
import { devolverPacote, type DevolucaoResult } from "@/lib/loja/shards/devolucao-server";

export type ShardsFalha = { ok: false; error: "fechada" | "login" | "muitas" | "falhou" | ComprarPacoteErro };

const FECHADA: ShardsFalha = { ok: false, error: "fechada" };
const MUITAS: ShardsFalha = { ok: false, error: "muitas" };
const DEZ_MINUTOS = 10 * 60_000;

async function quemEsta() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  return user;
}

export type ComprarShardsResult = { ok: true; orderId: string; method: PaymentMethod } | ShardsFalha;

const compraInput = z.object({ pacoteId: z.string().uuid(), method: z.enum(PAYMENT_METHODS) });

/** Abre o pedido do pacote (Pix na página ou o formulário do cartão) para quem está logado. */
export async function comprarShards(pacoteId: string, method: string): Promise<ComprarShardsResult> {
  if (!(await lojaShardsOn())) return FECHADA;
  if (!allowRequest("shards-pedido-ip", clientIp(await headers()), 60, DEZ_MINUTOS)) return MUITAS;
  const parsed = compraInput.safeParse({ pacoteId, method });
  if (!parsed.success) return { ok: false, error: "pacote" };
  const user = await quemEsta();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest("shards-pedido", user.id, 6, DEZ_MINUTOS)) return MUITAS;
  const origin = parseOrigin((await cookies()).get(ORIGIN_COOKIE)?.value);
  try {
    return await comprarPacote({ userId: user.id, email: user.email, pacoteId: parsed.data.pacoteId, method: parsed.data.method, origin });
  } catch (err) {
    console.error("[shards] comprar pacote falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "pagamento" };
  }
}

export type ConferirResult = { ok: true; status: string; shards: number | null; saldo: number | null } | ShardsFalha;

/** A página chama enquanto espera o pagamento: concilia com o Mercado Pago (no máximo a cada 3 s) e devolve o saldo. */
export async function conferirCompraDeShards(orderId: string): Promise<ConferirResult> {
  if (!z.string().uuid().safeParse(orderId).success) return { ok: false, error: "falhou" };
  const user = await quemEsta();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest("shards-conferir", user.id, 240, DEZ_MINUTOS)) return MUITAS;
  try {
    const db = createServiceClient();
    const ler = () => db.from("store_orders").select("user_id, status, shards").eq("id", orderId).maybeSingle();
    const antes = await ler();
    if (antes.error || !antes.data || antes.data.user_id !== user.id || antes.data.shards === null) return { ok: false, error: "falhou" };
    if (antes.data.status === "pendente") await reconcileStoreOrder(orderId);
    const depois = await ler();
    const progresso = await lerMeuProgresso();
    return { ok: true, status: depois.data?.status ?? antes.data.status, shards: antes.data.shards, saldo: progresso?.shards ?? null };
  } catch (err) {
    console.error("[shards] conferir pacote falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "falhou" };
  }
}

export type TrocarResult = TrocaResult | ShardsFalha;

async function trocar(chave: string, fazer: (userId: string) => Promise<TrocaResult>): Promise<TrocarResult> {
  if (!(await lojaShardsOn())) return FECHADA;
  const user = await quemEsta();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest(chave, user.id, 20, DEZ_MINUTOS)) return MUITAS;
  try {
    return await fazer(user.id);
  } catch (err) {
    console.error("[shards] troca falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "falhou" };
  }
}

/** 1.500 Shards viram 1 partida no saldo da fila da party. */
export async function trocarShardsPorPartida(): Promise<TrocarResult> {
  return trocar("shards-troca-partida", trocarPorPartida);
}

/** O cosmético entra na coleção pelo preço da raridade. */
export async function trocarShardsPorCosmetico(cosmeticId: string): Promise<TrocarResult> {
  if (!z.string().uuid().safeParse(cosmeticId).success) return { ok: false, motivo: "item" };
  return trocar("shards-troca-cosmetico", (userId) => trocarPorCosmetico(userId, cosmeticId));
}

export type DevolverResult = DevolucaoResult | ShardsFalha;

/** Arrependimento: o pacote não usado volta inteiro (estorno no Mercado Pago e débito dos Shards). */
export async function devolverPacoteDeShards(orderId: string): Promise<DevolverResult> {
  if (!(await lojaShardsOn())) return FECHADA;
  if (!z.string().uuid().safeParse(orderId).success) return { ok: false, motivo: "pedido" };
  const user = await quemEsta();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest("shards-devolucao", user.id, 6, DEZ_MINUTOS)) return MUITAS;
  try {
    return await devolverPacote(user.id, orderId);
  } catch (err) {
    console.error("[shards] devolução falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "falhou" };
  }
}
