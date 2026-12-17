// Trocas de Shards pelo servidor (spec: docs/loja/shards.md). Quem chama já conferiu a sessão: a pessoa é sempre a
// que está logada. O banco confere o saldo, debita e entrega na mesma transação (migration 224); aqui só se lê o
// resultado.

import "server-only";
import { isRetiredCosmetic } from "@/lib/cosmetic-retirement";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import { isTestMode } from "@/lib/mercadopago";

export type MotivoSemTroca = "steam" | "saldo" | "fila" | "item" | "tem" | "pessoa";

export type TrocaResult = { ok: true; saldo: number; preco: number } | { ok: false; motivo: MotivoSemTroca; saldo?: number };

const respostaSchema = z.object({
  ok: z.boolean(),
  motivo: z.enum(["steam", "saldo", "fila", "item", "tem", "pessoa"]).optional(),
  saldo: z.number().int().nullish(),
  preco: z.number().int().nullish(),
});

function lerResposta(data: unknown): TrocaResult {
  const parsed = respostaSchema.safeParse(data);
  if (!parsed.success) throw new Error("resposta da troca fora do formato");
  const r = parsed.data;
  if (r.ok) return { ok: true, saldo: r.saldo ?? 0, preco: r.preco ?? 0 };
  return { ok: false, motivo: r.motivo ?? "item", ...(typeof r.saldo === "number" ? { saldo: r.saldo } : {}) };
}

/** 1.500 Shards viram 1 partida no saldo da fila da party (pede a Steam vinculada). */
export async function trocarPorPartida(userId: string): Promise<TrocaResult> {
  const { data, error } = await createServiceClient().rpc("shards_trocar_por_partida", { p_user_id: userId, p_is_test: isTestMode() });
  if (error) throw new Error(`trocar por partida falhou: ${error.message}`);
  return lerResposta(data);
}

/** O cosmético entra na coleção da pessoa pelo preço da raridade. */
export async function trocarPorCosmetico(userId: string, cosmeticId: string): Promise<TrocaResult> {
  const db = createServiceClient();
  const { data: item, error: lookupError } = await db.from("cosmetics").select("slug").eq("id", cosmeticId).eq("active", true).maybeSingle();
  if (lookupError) throw new Error(`consultar cosmético da troca falhou: ${lookupError.message}`);
  if (!item || isRetiredCosmetic(item.slug)) return { ok: false, motivo: "item" };

  const { data, error } = await db.rpc("shards_trocar_por_cosmetico", { p_user_id: userId, p_cosmetic_id: cosmeticId });
  if (error) throw new Error(`trocar por cosmético falhou: ${error.message}`);
  return lerResposta(data);
}
