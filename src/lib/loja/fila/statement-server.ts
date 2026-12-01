// Lê o extrato de uma pessoa no banco (service role) e monta com buildStatement. Quem chama confere antes
// que é a própria pessoa (página /party) ou o admin (mesa da fila). Lido só quando alguém abre o extrato.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { PARTY_PRODUCT_SLUG } from "./server";
import { buildStatement, type StatementEvent } from "./statement";

const ROWS = 200;

export async function readStatement(userId: string, isTest: boolean): Promise<StatementEvent[]> {
  const db = createServiceClient();
  const [orders, bookings, plays, changes] = await Promise.all([
    db
      .from("store_orders")
      .select("id, quantity, amount_cents, paid_amount_cents, paid_at, created_at, variant_label, payment_method, details, store_products!inner (slug)")
      .eq("user_id", userId)
      .eq("is_test", isTest)
      .in("status", ["pago", "reembolsado"])
      .eq("store_products.slug", PARTY_PRODUCT_SLUG)
      .order("created_at", { ascending: false })
      .limit(ROWS),
    db
      .from("store_bookings")
      .select("id, order_id, source, modo, queue_state, queue_exit, created_at, finished_at")
      .eq("user_id", userId)
      .eq("is_test", isTest)
      .eq("kind", "live")
      .not("queue_state", "is", null)
      .order("created_at", { ascending: false })
      .limit(ROWS),
    db
      .from("party_participacoes")
      .select("booking_id, played_at, dota_match_id")
      .eq("user_id", userId)
      .eq("is_test", isTest)
      .eq("kind", "jogou")
      .not("booking_id", "is", null)
      .order("played_at", { ascending: false })
      .limit(ROWS),
    db
      .from("store_saldo_ajustes")
      .select("booking_id, motivo, saldo_antes, saldo_depois, created_at")
      .eq("user_id", userId)
      .eq("is_test", isTest)
      .order("created_at", { ascending: false })
      .limit(ROWS),
  ]);
  const failed = orders.error ?? bookings.error ?? plays.error ?? changes.error;
  if (failed) throw new Error(`ler o extrato falhou: ${failed.message}`);
  return buildStatement({ orders: orders.data ?? [], bookings: bookings.data ?? [], plays: plays.data ?? [], changes: changes.data ?? [] });
}

/** O extrato da pessoa dona de uma compra da fila (a mesa só conhece a compra que representa a pessoa). */
export async function readStatementForBooking(bookingId: string): Promise<StatementEvent[] | null> {
  const { data, error } = await createServiceClient().from("store_bookings").select("user_id, is_test").eq("id", bookingId).maybeSingle();
  if (error) throw new Error(`ler a compra do extrato falhou: ${error.message}`);
  if (!data?.user_id) return null;
  return readStatement(data.user_id, data.is_test);
}
