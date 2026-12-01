// A última compra paga de cada um na fila (as partidas da fila que ela creditou e a hora do pagamento), para o aviso
// de compra no chat da live (pedido do PPA de 01/12/2026: "quantas partidas foram"). O saldo não sai daqui.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { LastPurchase } from "./model";

interface CompraRow {
  user_id: string | null;
  paid_at: string | null;
  store_bookings: { seats: number; kind: string }[] | null;
}

export async function lastPurchases(ids: string[], isTest: boolean): Promise<Map<string, LastPurchase>> {
  const out = new Map<string, LastPurchase>();
  if (ids.length === 0) return out;
  const { data, error } = await createServiceClient()
    .from("store_orders")
    .select("user_id, paid_at, store_bookings (seats, kind)")
    .in("user_id", ids)
    .eq("status", "pago")
    .eq("is_test", isTest)
    .not("paid_at", "is", null)
    .order("paid_at", { ascending: false })
    .returns<CompraRow[]>();
  // Sem a última compra, o aviso sai sem o número: a fila continua.
  if (error) {
    console.error("[fila] ler as últimas compras falhou:", error.message);
    return out;
  }
  for (const o of data ?? []) {
    if (!o.user_id || !o.paid_at || out.has(o.user_id)) continue;
    const partidas = (o.store_bookings ?? []).filter((b) => b.kind === "live").reduce((soma, b) => soma + b.seats, 0);
    if (partidas > 0) out.set(o.user_id, { matches: partidas, at: o.paid_at });
  }
  return out;
}
