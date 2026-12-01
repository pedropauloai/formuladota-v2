// Leitura da fila da party no servidor. Service role: as reservas não têm leitura pública, e daqui
// só saem nome público, números e a vez de quem está logado. Spec: docs/loja/fila-da-party.md.

import "server-only";
import { cache } from "react";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { isTestMode } from "@/lib/mercadopago";
import { getIdentityMap } from "@/lib/queries/identities";
import { reconcileStoreOrder } from "@/lib/loja/order-payments";
import { steam64To32 } from "@/lib/dota/opendota";
import { battlepassMembers } from "@/lib/battlepass/server";
import {
  aggregateByPerson,
  orderEntries,
  queuePositions,
  summarizeMine,
  toPublicQueue,
  type MyBookingRow,
  type MyEntryState,
  type MyPendingOrder,
  type MyQueueEntry,
  type PublicOffer,
  type PublicQueue,
  type QueueEntry,
  type QueueLive,
  type QueueSnapshot,
  type QueueView,
  toQueueExit,
  toQueueSource,
} from "./model";
import { lastPurchases } from "./ultima-compra";

/** Produto das partidas na party (catálogo da versão B). */
export const PARTY_PRODUCT_SLUG = "vaga-na-party";

const ACTIVE_STATES = ["aguardando", "na_party"];
/** Quem jogou ou saiu continua vendo o próprio resultado na página por algumas horas. */
const MINE_WINDOW_MS = 12 * 60 * 60 * 1000;
/** O Pix da fila vence em 30 minutos; 35 cobre o relógio do Mercado Pago. */
const PENDING_WINDOW_MS = 35 * 60 * 1000;

interface LiveRow {
  id: string;
  status: string;
  starts_at: string;
  on_air_at: string | null;
  party_seats: number;
  seats_per_match: number;
  youtube_video_id: string | null;
  match_count: number;
}

async function readLive(isTest: boolean): Promise<QueueLive | null> {
  const supabase = createServiceClient();
  const { data: liveId, error } = await supabase.rpc("party_fila_live_atual", { p_is_test: isTest });
  if (error) throw new Error(`ler a live da fila falhou: ${error.message}`);
  if (!liveId) return null;
  const [live, occupied] = await Promise.all([
    supabase
      .from("store_live_sessions")
      .select("id, status, starts_at, on_air_at, party_seats, seats_per_match, youtube_video_id, match_count")
      .eq("id", liveId)
      .maybeSingle<LiveRow>(),
    supabase.rpc("party_fila_ocupacao", { p_live_id: liveId }),
  ]);
  const failed = live.error ?? occupied.error;
  if (failed) throw new Error(`ler a live da fila falhou: ${failed.message}`);
  if (!live.data) return null;
  return {
    id: live.data.id,
    status: live.data.status === "ao_vivo" || live.data.status === "fila" ? live.data.status : "marcada",
    startsAt: live.data.starts_at,
    onAirAt: live.data.on_air_at,
    queueSize: live.data.party_seats,
    seatsPerMatch: live.data.seats_per_match,
    occupied: occupied.data ?? 0,
    youtubeVideoId: live.data.youtube_video_id,
    matchesDone: live.data.match_count,
  };
}

/** Partidas de cada um na live atual (o "2ª partida hoje"). */
async function playedToday(liveId: string | null, isTest: boolean): Promise<Map<string, number>> {
  if (!liveId) return new Map();
  const { data, error } = await createServiceClient()
    .from("party_participacoes")
    .select("user_id")
    .eq("live_session_id", liveId)
    .eq("is_test", isTest)
    .eq("kind", "jogou");
  if (error) throw new Error(`ler as partidas de hoje falhou: ${error.message}`);
  const out = new Map<string, number>();
  for (const row of data ?? []) if (row.user_id) out.set(row.user_id, (out.get(row.user_id) ?? 0) + 1);
  return out;
}

async function readEntries(isTest: boolean, live: QueueLive | null): Promise<QueueEntry[]> {
  const { data, error } = await createServiceClient()
    .from("store_bookings")
    .select("id, seats, matches_played, queue_state, queued_at, called_at, user_id, source, store_live_sessions!inner (starts_at)")
    .eq("is_test", isTest)
    .in("queue_state", ACTIVE_STATES)
    .order("queued_at", { ascending: true })
    .limit(300);
  if (error) throw new Error(`ler a fila falhou: ${error.message}`);
  const [turns, today] = await Promise.all([
    lastTurns((data ?? []).map((row) => row.user_id), isTest),
    playedToday(live && live.status !== "fila" ? live.id : null, isTest),
  ]);
  // A fila da live atual inclui quem não jogou nas anteriores; a reserva de uma live futura espera a vez dela.
  // Na fila aberta (sem live), entra todo mundo que espera.
  const cutoff = live?.status === "fila" ? Number.POSITIVE_INFINITY : live ? Date.parse(live.startsAt) : Date.now();
  const rows: QueueEntry[] = (data ?? [])
    .filter((row) => Date.parse(row.store_live_sessions.starts_at) <= cutoff)
    .map((row) => ({
      id: row.id,
      userId: row.user_id,
      state: row.queue_state === "na_party" ? "na_party" : "aguardando",
      matches: row.seats,
      played: row.matches_played,
      queuedAt: row.queued_at ?? new Date(0).toISOString(),
      calledAt: row.called_at,
      lastTurnAt: row.user_id ? (turns.get(row.user_id) ?? null) : null,
      source: toQueueSource(row.source),
      playedToday: row.user_id ? (today.get(row.user_id) ?? 0) : 0,
    }));
  // Quem comprou mais de uma vez aparece uma vez só, com o saldo somado.
  return aggregateByPerson(rows);
}

/** Última vez de cada um na party do PPA (o revezamento da fila, migration 192). */
async function lastTurns(userIds: (string | null)[], isTest: boolean): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))];
  if (ids.length === 0) return new Map();
  const { data, error } = await createServiceClient().rpc("party_ultima_vez", { p_user_ids: ids, p_is_test: isTest });
  if (error) throw new Error(`ler o revezamento falhou: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.user_id, row.ultima]));
}

interface OfferRow {
  live_seat: string | null;
  volume_min: number | null;
  volume_price_cents: number | null;
  store_product_variants: Array<{ price_cents: number; active: boolean; display_order: number }>;
}

/** O preço muda pouco e os overlays consultam a cada poucos segundos: cada servidor guarda por 30 s. */
const OFFER_TTL_MS = 30_000;
let offerMemo: { at: number; value: PublicOffer | null } | null = null;

/**
 * As partidas à venda agora, como a página vende: o produto ativo, o preço da primeira opção ativa e o de
 * volume. A mesa da fila sugere por ele as partidas de um Pix que chegou fora da loja.
 */
export async function readOffer(): Promise<PublicOffer | null> {
  if (offerMemo && Date.now() - offerMemo.at < OFFER_TTL_MS) return offerMemo.value;
  let query = createServiceClient()
    .from("store_products")
    .select("live_seat, volume_min, volume_price_cents, store_product_variants (price_cents, active, display_order)")
    .eq("slug", PARTY_PRODUCT_SLUG)
    .eq("active", true);
  // O produto do teste de ponta a ponta nunca aparece com a credencial de produção (como no catálogo).
  if (!isTestMode()) query = query.eq("is_test", false);
  const { data, error } = await query.maybeSingle<OfferRow>();
  if (error) throw new Error(`ler a oferta das partidas falhou: ${error.message}`);
  const variant = (data?.store_product_variants ?? []).filter((v) => v.active).sort((a, b) => a.display_order - b.display_order)[0];
  const value: PublicOffer | null =
    data && data.live_seat === "party" && variant
      ? { priceCents: variant.price_cents, volumeMin: data.volume_min, volumePriceCents: data.volume_price_cents, mode: "partidas" }
      : null;
  offerMemo = { at: Date.now(), value };
  return value;
}

/** Live da fila e as entradas em ordem (party primeiro). */
export async function getQueueSnapshot(): Promise<QueueSnapshot> {
  const isTest = isTestMode();
  const live = await readLive(isTest);
  return { live, entries: orderEntries(await readEntries(isTest, live)) };
}

/** O JSON público da fila: o que a página e os overlays mostram. */
export async function getPublicQueue(snapshot?: QueueSnapshot): Promise<PublicQueue> {
  const current = snapshot ?? (await getQueueSnapshot());
  const ids = current.entries.map((e) => e.userId).filter((id): id is string => !!id);
  const [identities, members, offer, compras] = await Promise.all([
    getIdentityMap(await createClient(), ids), battlepassMembers(ids), readOffer(), lastPurchases(ids, isTestMode()),
  ]);
  return toPublicQueue(current, (id) => (id ? identities.get(id) : undefined), new Date(), (id) => !!id && members.has(id), offer, (id) => (id ? compras.get(id) : undefined));
}

export interface ViewerSteam {
  steamId64: string;
  persona: string | null;
  /** ID de amigo do Dota: é por ele que o Pedro convida. */
  dotaId: string;
}

/** A Steam vinculada de quem está logado; a vaga exige, porque o convite sai por ela. */
export async function getViewerSteam(userId: string): Promise<ViewerSteam | null> {
  const { data, error } = await createServiceClient().from("steam_links").select("steam_id_64, persona").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`ler a Steam vinculada falhou: ${error.message}`);
  if (!data || !/^\d{17}$/.test(data.steam_id_64)) return null;
  return { steamId64: data.steam_id_64, persona: data.persona, dotaId: String(steam64To32(data.steam_id_64)) };
}

/** Há live no ar? Para o sinal da aba Loja e o botão da barra inferior. */
export const isLiveOnAir = cache(async (): Promise<boolean> => {
  const { data, error } = await createServiceClient()
    .from("store_live_sessions")
    .select("id")
    .eq("status", "ao_vivo")
    .eq("is_test", isTestMode())
    .limit(1);
  if (error) {
    console.error("[fila] ler live no ar falhou:", error.message);
    return false;
  }
  return (data ?? []).length > 0;
});

export async function readPendingOrder(userId: string, isTest: boolean): Promise<MyPendingOrder | null> {
  const { data, error } = await createServiceClient()
    .from("store_orders")
    .select("id, payment_method, quantity, amount_cents, buyer_email, pix_copia_e_cola, pix_qr_base64, pix_expires_at, store_products!inner (slug)")
    .eq("user_id", userId)
    .eq("is_test", isTest)
    .eq("status", "pendente")
    .eq("store_products.slug", PARTY_PRODUCT_SLUG)
    .gte("created_at", new Date(Date.now() - PENDING_WINDOW_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`ler pedido pendente falhou: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    method: data.payment_method === "cartao" ? "cartao" : "pix",
    quantity: data.quantity,
    amountCents: data.amount_cents,
    email: data.buyer_email ?? null,
    pix: data.pix_copia_e_cola
      ? { copiaECola: data.pix_copia_e_cola, qrDataUrl: data.pix_qr_base64 ? `data:image/png;base64,${data.pix_qr_base64}` : null, expiresAt: data.pix_expires_at }
      : null,
  };
}

async function readMyBookings(userId: string, isTest: boolean, snapshot: QueueSnapshot): Promise<MyQueueEntry[]> {
  const { data, error } = await createServiceClient()
    .from("store_bookings")
    .select("id, seats, matches_played, queue_state, queue_exit, called_at, no_shows, queued_at, source")
    .eq("user_id", userId)
    .eq("is_test", isTest)
    // Quem espera ou joga aparece sempre; quem acabou o saldo ou teve a compra cancelada, só nas
    // últimas 12 horas.
    .or(`queue_state.in.(aguardando,na_party),and(queue_state.not.is.null,updated_at.gte."${new Date(Date.now() - MINE_WINDOW_MS).toISOString()}")`)
    .order("queued_at", { ascending: true });
  if (error) throw new Error(`ler a minha vez falhou: ${error.message}`);
  const rows: MyBookingRow[] = (data ?? []).map((row) => ({
    id: row.id,
    state: (row.queue_state ?? "removido") as MyEntryState,
    matches: row.seats,
    played: row.matches_played,
    noShows: row.no_shows,
    calledAt: row.called_at,
    queuedAt: row.queued_at ?? new Date(0).toISOString(),
    exit: toQueueExit(row.queue_exit),
    source: toQueueSource(row.source),
  }));
  return summarizeMine(rows, queuePositions(snapshot));
}

/**
 * Fila pública e, com login, a vez da pessoa. Concilia antes o Pix pendente com o Mercado Pago (no
 * máximo uma consulta a cada 3 s por pedido): a página que espera o pagamento já mostra a posição.
 */
export async function getQueueState(userId: string | null): Promise<QueueView> {
  const isTest = isTestMode();
  let pending = userId ? await readPendingOrder(userId, isTest) : null;
  if (userId && pending && (await reconcileStoreOrder(pending.id)) !== "nada") pending = await readPendingOrder(userId, isTest);
  const snapshot = await getQueueSnapshot();
  const [queue, entries] = await Promise.all([getPublicQueue(snapshot), userId ? readMyBookings(userId, isTest, snapshot) : null]);
  return { queue, mine: userId && entries ? { entries, pending } : null };
}
