// Painel do PPA para operar a fila durante a live: lê a fila (uma linha por pessoa, com o saldo
// somado) com a Steam de cada um (para o convite) e chama as funções do banco, que travam a linha da
// live. Service role; quem chama (as ações do painel) confere antes se é admin.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { isTestMode } from "@/lib/mercadopago";
import { getIdentityMap } from "@/lib/queries/identities";
import { steam64To32 } from "@/lib/dota/opendota";
import type { PixForaOrigem } from "@/lib/loja/pix-fora";
import { getQueueSnapshot } from "./server";
import { queuePositions, toQueueExit, type QueueExit, type QueueLive, type QueueState } from "./model";

export interface AdminQueueEntry {
  id: string;
  state: QueueState;
  position: number | null;
  matchesUntilTurn: number | null;
  matches: number;
  played: number;
  noShows: number;
  queuedAt: string;
  calledAt: string | null;
  name: string;
  avatarUrl: string | null;
  steamPersona: string | null;
  steamProfileUrl: string | null;
  dotaFriendId: string | null;
  /** Comprou numa live anterior e passou para esta. */
  carriedOver: boolean;
  /** Comprou fora da live, na fila aberta. */
  boughtOffline: boolean;
  /** Entrou pelo Battlepass, sem pagar a vaga. */
  battlepass: boolean;
  /** O Pedro pôs na fila pelo painel, sem pagamento. */
  courtesy: boolean;
  /** Partida trocada por Shards na /planos (migration 224). */
  shardsTrade?: boolean;
  /** Partidas jogadas na live atual. */
  playedToday: number;
  /** Última vez na party do PPA: a base do revezamento (null = nunca jogou). */
  lastTurnAt: string | null;
}

export interface AdminFinishedEntry {
  id: string;
  name: string;
  /** Opcionais para as telas de prévia, que montam a entrada à mão. */
  userId?: string | null;
  avatarUrl?: string | null;
  state: "concluido" | "removido";
  exit: QueueExit | null;
  matches: number;
  played: number;
  finishedAt: string | null;
}

export interface AdminQueue {
  live: QueueLive | null;
  entries: AdminQueueEntry[];
  finished: AdminFinishedEntry[];
}

const FINISHED_WINDOW_MS = 12 * 60 * 60 * 1000;

/** ID do Dota que o pedido guardou (compra sem Steam vinculada, anterior à fila). */
function orderDotaId(details: unknown): string | null {
  const value = details && typeof details === "object" ? (details as Record<string, unknown>).dota_id : null;
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
}

/** O id de quem opera, se for admin (ele lidera o grupo da party no site); null para os outros. */
export async function adminUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  return data?.is_admin === true ? user.id : null;
}

export async function isAdminUser(): Promise<boolean> {
  return (await adminUserId()) !== null;
}

async function readFinished(isTest: boolean) {
  const { data, error } = await createServiceClient()
    .from("store_bookings")
    .select("id, seats, matches_played, queue_state, queue_exit, finished_at, user_id")
    .eq("is_test", isTest)
    .in("queue_state", ["concluido", "removido"])
    .gte("updated_at", new Date(Date.now() - FINISHED_WINDOW_MS).toISOString())
    .order("finished_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`ler quem já jogou falhou: ${error.message}`);
  return data ?? [];
}

async function readDetails(ids: string[], userIds: string[]) {
  const supabase = createServiceClient();
  const none = Promise.resolve({ data: [], error: null });
  const [bookings, steam] = await Promise.all([
    ids.length
      ? supabase
          .from("store_bookings")
          .select("id, no_shows, live_session_id, store_orders (buyer_name, details), store_live_sessions (status)")
          .in("id", ids)
      : none,
    userIds.length ? supabase.from("steam_links").select("user_id, steam_id_64, persona").in("user_id", userIds) : none,
  ]);
  const failed = bookings.error ?? steam.error;
  if (failed) throw new Error(`ler detalhes da fila falhou: ${failed.message}`);
  return {
    booking: new Map((bookings.data ?? []).map((b) => [b.id, b])),
    steam: new Map((steam.data ?? []).map((s) => [s.user_id, s])),
  };
}

export async function getAdminQueue(): Promise<AdminQueue> {
  const isTest = isTestMode();
  const [snapshot, finishedRows] = await Promise.all([getQueueSnapshot(), readFinished(isTest)]);
  const userIds = [...snapshot.entries.map((e) => e.userId), ...finishedRows.map((r) => r.user_id)].filter((id): id is string => !!id);
  const [details, identities] = await Promise.all([
    readDetails(snapshot.entries.map((e) => e.id), [...new Set(userIds)]),
    getIdentityMap(await createClient(), userIds),
  ]);
  const positions = queuePositions(snapshot);
  const entries = snapshot.entries.map((e): AdminQueueEntry => {
    const steam = e.userId ? details.steam.get(e.userId) : undefined;
    const who = e.userId ? identities.get(e.userId) : undefined;
    const booking = details.booking.get(e.id);
    const boughtOffline = booking?.store_live_sessions?.status === "fila";
    return {
      id: e.id,
      state: e.state,
      position: positions.get(e.id)?.position ?? null,
      matchesUntilTurn: positions.get(e.id)?.matchesUntilTurn ?? null,
      matches: e.matches,
      played: e.played,
      noShows: booking?.no_shows ?? 0,
      queuedAt: e.queuedAt,
      calledAt: e.calledAt,
      name: who?.name ?? steam?.persona ?? booking?.store_orders?.buyer_name ?? "Jogador",
      avatarUrl: who?.avatarUrl ?? null,
      steamPersona: steam?.persona ?? null,
      steamProfileUrl: steam ? `https://steamcommunity.com/profiles/${steam.steam_id_64}` : null,
      dotaFriendId: steam ? String(steam64To32(steam.steam_id_64)) : orderDotaId(booking?.store_orders?.details),
      carriedOver: !!snapshot.live && !!booking && !boughtOffline && booking.live_session_id !== snapshot.live.id,
      boughtOffline,
      battlepass: e.source === "battlepass",
      courtesy: e.source === "cortesia",
      shardsTrade: e.source === "shards",
      playedToday: e.playedToday ?? 0,
      lastTurnAt: e.lastTurnAt ?? null,
    };
  });
  // Saldo que acabou ou compra cancelada: quem tem saldo está na fila (fila eterna, migration 205).
  const finished = finishedRows.map((r): AdminFinishedEntry => {
    const exit = toQueueExit(r.queue_exit);
    const who = identities.get(r.user_id ?? "");
    return {
      id: r.id,
      name: who?.name ?? "Jogador",
      userId: r.user_id,
      avatarUrl: who?.avatarUrl ?? null,
      state: r.queue_state === "removido" ? "removido" : "concluido",
      exit,
      matches: r.seats,
      played: r.matches_played,
      finishedAt: r.finished_at,
    };
  });
  return { live: snapshot.live, entries, finished };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  // Os nomes das funções são fixos neste arquivo; o tipo gerado do banco não aceita nome dinâmico.
  const client = createServiceClient() as unknown as {
    rpc: (fn: string, params: Record<string, unknown>) => PromiseLike<{ data: T; error: { message: string } | null }>;
  };
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`${name} falhou: ${error.message}`);
  return data;
}

/** O Pix que chegou fora da loja (decisão 31), como o PPA registra na mesa. */
export interface OutsidePix {
  userId: string;
  amountCents: number;
  matches: number;
  origem: PixForaOrigem;
  paidAt: string;
  observacao?: string;
}

/**
 * Pedido pago com o jeito de pagamento pix_fora e a reserva na fila, como a compra do site, sem aviso de
 * venda; devolve o pedido, ou null quando o banco recusa (fora dos limites, ou quem registra não é admin).
 */
async function registerOutsidePix(pix: OutsidePix, adminId: string): Promise<string | null> {
  const { data, error } = await createServiceClient().rpc("party_fila_registrar_pix_fora", {
    p_user_id: pix.userId,
    p_amount_cents: pix.amountCents,
    p_matches: pix.matches,
    p_origem: pix.origem,
    p_paid_at: pix.paidAt,
    p_is_test: isTestMode(),
    p_admin_id: adminId,
    p_observacao: pix.observacao,
  });
  if (error) throw new Error(`party_fila_registrar_pix_fora falhou: ${error.message}`);
  // O tipo gerado do banco não marca, mas a função devolve null quando recusa.
  const orderId: string | null = data;
  return orderId;
}

/** Um tamanho só: o que o Pedro põe na live vale também para a fila aberta, fora dela. */
async function mirrorToOpenQueue(isTest: boolean, queueSize: number, seatsPerMatch: number): Promise<void> {
  const { error } = await createServiceClient()
    .from("store_live_sessions")
    .update({ party_seats: queueSize, seats_per_match: seatsPerMatch })
    .eq("status", "fila")
    .eq("is_test", isTest);
  if (error) throw new Error(`mudar o tamanho da fila aberta falhou: ${error.message}`);
}

/** Operações da fila. Cada uma devolve o que o banco respondeu (null/false = nada mudou). */
export const queueOps = {
  /** Abre a live com o tamanho e os lugares da fila aberta: o primeiro chamado da party faz isso sozinho. */
  openAuto: () =>
    rpc<string | null>("party_fila_abrir_live", { p_is_test: isTestMode(), p_party_seats: null, p_seats_per_match: null, p_youtube_video_id: null }),
  close: (liveId: string) => rpc<boolean>("party_fila_encerrar_live", { p_live_id: liveId }),
  call: (liveId: string, bookingId: string | null) => rpc<string | null>("party_fila_chamar", { p_live_id: liveId, p_booking_id: bookingId }),
  played: (bookingId: string) => rpc<string | null>("party_fila_jogou", { p_booking_id: bookingId }),
  /**
   * -1 = essa partida já tinha sido marcada (segundo toque ou repetição da requisição). Com a partida
   * (ID, hora em que acabou e quem a OpenDota mostrou no time do PPA), grava a participação de cada um.
   */
  matchOver: (liveId: string, expectedCount: number, match?: { matchId: string; playedAt: string; confirmedUserIds: string[] }) =>
    rpc<number>("party_fila_partida_terminou", {
      p_live_id: liveId,
      p_expected_count: expectedCount,
      p_dota_match_id: match ? Number(match.matchId) : null,
      p_played_at: match?.playedAt ?? null,
      p_confirmed: match?.confirmedUserIds ?? null,
    }),
  /** Tira da party de volta para a fila, no mesmo lugar, sem gastar a vez: joga quem está presente. */
  leaveParty: (bookingId: string) => rpc<boolean>("party_fila_tirar_da_party", { p_booking_id: bookingId }),
  /** Cortesia: põe na fila sem pagamento, ou soma partidas à cortesia que a pessoa já tem; o histórico do saldo guarda quem deu. */
  addCourtesy: (userId: string, matches: number, adminId: string | null) =>
    rpc<string | null>("party_fila_adicionar_cortesia", { p_user_id: userId, p_matches: matches, p_is_test: isTestMode(), p_admin_id: adminId }),
  /**
   * Muda o saldo da pessoa da compra que a representa para o número pedido, de 0 (tira da fila e da
   * party) a 99, e grava no histórico quem mudou; devolve o saldo novo, ou null quando nada mudou.
   */
  setBalance: (bookingId: string, balance: number, adminId: string) =>
    rpc<number | null>("party_fila_mudar_saldo", { p_booking_id: bookingId, p_saldo: balance, p_admin_id: adminId }),
  registerOutsidePix,
};

/**
 * Muda o tamanho da fila, os lugares por partida e o vídeo da live (sem mexer em quem já pagou).
 * Vale para a fila aberta também, que não guarda vídeo: o vídeo é de uma transmissão.
 */
export async function resizeLive(liveId: string, queueSize: number, seatsPerMatch: number, youtubeVideoId?: string): Promise<void> {
  const supabase = createServiceClient();
  const { data: live, error: readError } = await supabase.from("store_live_sessions").select("status, is_test").eq("id", liveId).maybeSingle();
  if (readError) throw new Error(`ler a live falhou: ${readError.message}`);
  if (!live) return;
  const video = youtubeVideoId && live.status !== "fila" ? { youtube_video_id: youtubeVideoId } : {};
  const { error } = await supabase
    .from("store_live_sessions")
    .update({ party_seats: queueSize, seats_per_match: seatsPerMatch, ...video })
    .eq("id", liveId)
    .in("status", ["marcada", "ao_vivo", "fila"]);
  if (error) throw new Error(`mudar as vagas da live falhou: ${error.message}`);
  if (live.status === "ao_vivo") await mirrorToOpenQueue(live.is_test, queueSize, seatsPerMatch);
}
