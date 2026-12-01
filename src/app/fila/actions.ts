"use server";

// Ações da página da fila: comprar partidas (Pix na página ou cartão no Mercado Pago) e ler o próprio
// extrato. Quem tem saldo fica na fila até ele acabar (fila eterna, migration 205), então não há sair nem
// voltar. O resto da página só lê (rotas /api/party/fila e /minha).

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { lojaPreviaLocal } from "@/lib/loja/preview";
import { ORIGIN_COOKIE, parseOrigin } from "@/lib/loja/attribution";
import { allowRequest, clientIp } from "@/lib/loja/rate-limit";
import { PAYMENT_METHODS } from "@/lib/loja/checkout-schema";
import { buySeat, type BuySeatResult } from "@/lib/loja/fila/purchase";
import { readStatement } from "@/lib/loja/fila/statement-server";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { isTestMode } from "@/lib/mercadopago";

export type GarantirVagaResult = BuySeatResult | { ok: false; error: "login" | "muitas" };

const input = z.object({ quantity: z.number().int().min(1).max(20), method: z.enum(PAYMENT_METHODS) });

export async function garantirVaga(quantity: number, method: string): Promise<GarantirVagaResult> {
  const { loja } = await getFeatureFlags();
  if (!loja && !lojaPreviaLocal()) return { ok: false, error: "fechada" };
  // Cada pedido abre uma cobrança no Mercado Pago. O freio é por pessoa (comprar exige login); o por
  // IP é largo, porque na operadora de celular muita gente sai pelo mesmo IP (CGNAT).
  if (!allowRequest("fila-pedido-ip", clientIp(await headers()), 60, 10 * 60_000)) return { ok: false, error: "muitas" };
  const parsed = input.safeParse({ quantity, method });
  if (!parsed.success) return { ok: false, error: "quantidade" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest("fila-pedido", user.id, 6, 10 * 60_000)) return { ok: false, error: "muitas" };
  const origin = parseOrigin((await cookies()).get(ORIGIN_COOKIE)?.value);
  try {
    return await buySeat({ userId: user.id, email: user.email, quantity: parsed.data.quantity, method: parsed.data.method, origin });
  } catch (err) {
    console.error("[fila] comprar partidas falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "pagamento" };
  }
}

export type MeuExtratoResult = { ok: true; events: StatementEvent[] } | { ok: false; error: "login" | "muitas" | "extrato" };

/** O extrato de quem está logado: compras, cortesias, partidas jogadas e mudanças do PPA. */
export async function meuExtrato(): Promise<MeuExtratoResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "login" };
  if (!allowRequest("fila-extrato", user.id, 30, 10 * 60_000)) return { ok: false, error: "muitas" };
  try {
    return { ok: true, events: await readStatement(user.id, isTestMode()) };
  } catch (err) {
    console.error("[fila] ler o extrato falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "extrato" };
  }
}
