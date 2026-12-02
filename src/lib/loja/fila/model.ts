// Regra pura da fila da party: ordem, partidas até a vez e o que o JSON público mostra.
// Sem banco: server.ts lê as reservas e entrega aqui. Spec: docs/loja/fila-da-party.md (decisão 27).

export type QueueState = "aguardando" | "na_party";

/** Compra paga (pedido da loja), entrada antiga do Battlepass (migration 192), cortesia do PPA pelo painel (migration 178)
 *  ou partida trocada por Shards (migration 224). */
export type QueueSource = "pedido" | "battlepass" | "cortesia" | "shards";

export function toQueueSource(value: string | null): QueueSource {
  return value === "battlepass" || value === "cortesia" || value === "shards" ? value : "pedido";
}

export interface QueueEntry {
  /** ID da reserva (store_bookings) que representa a pessoa na fila: vai para o JSON público e não identifica ninguém. */
  id: string;
  /** Dono da reserva: só o servidor usa, para o nome público e para achar a vez de quem está logado. */
  userId: string | null;
  state: QueueState;
  /** Partidas compradas, somadas as compras da pessoa que ainda têm saldo. */
  matches: number;
  played: number;
  queuedAt: string;
  calledAt: string | null;
  /** Última vez na party do PPA (jogou ou não apareceu): o revezamento ordena por ela; null = nunca jogou. */
  lastTurnAt?: string | null;
  source?: QueueSource;
  /** Partidas jogadas na live atual: o "2ª partida hoje" da página e dos overlays. */
  playedToday?: number;
}

/** No ar, a próxima marcada, ou a fila aberta: sem live, a compra entra na fila da próxima (migration 177). */
export type LiveStatus = "ao_vivo" | "marcada" | "fila";

export interface QueueLive {
  id: string;
  status: LiveStatus;
  /** Na fila aberta, uma data fixa no passado (a fila dela inclui todas as lives). */
  startsAt: string;
  onAirAt: string | null;
  /** Tamanho da fila (store_live_sessions.party_seats); desde a 203 só a vaga do dia antiga conta nele. */
  queueSize: number;
  /** Lugares na party por partida: o PPA e até 4. */
  seatsPerMatch: number;
  /** Partidas que ocupam a fila (party_fila_ocupacao no banco). */
  occupied: number;
  youtubeVideoId: string | null;
  /** Partidas já terminadas nesta live: o painel manda esse número em "Partida terminou". */
  matchesDone: number;
}

export interface QueueSnapshot {
  live: QueueLive | null;
  /** Em ordem: a party primeiro, depois a fila. Uma linha por pessoa. */
  entries: QueueEntry[];
}

/**
 * Nome, foto, partidas de hoje e a última compra paga: o saldo de cada um não sai do servidor. A última compra
 * (partidas e hora) sai para o aviso de compra no chat da live (pedido do PPA de 01/12/2026: "quantas partidas foram").
 */
export interface PublicEntry {
  id: string;
  name: string;
  avatarUrl: string | null;
  /** Tem o Battlepass ativo: o selo ao lado do nome. */
  battlepass: boolean;
  playedToday: number;
  /** Partidas da última compra paga; null sem compra (cortesia, Battlepass). */
  lastPurchaseMatches: number | null;
  /** Hora do pagamento dessa compra; muda quando a pessoa compra de novo. */
  lastPurchaseAt: string | null;
}

/** A última compra paga de alguém: as partidas que ela creditou e quando foi paga. */
export interface LastPurchase {
  matches: number;
  at: string;
}

export interface PublicQueuedEntry extends PublicEntry {
  position: number;
  /** Partidas até entrar na party; 0 = entra quando o PPA chamar o próximo. */
  matchesUntilTurn: number;
}

/** O maior tamanho que o banco aceita para a fila (store_live_sessions.party_seats). */
export const FILA_SEM_LIMITE = 100;

export interface PublicLive {
  status: LiveStatus;
  /** Null na fila aberta: não há live marcada. */
  startsAt: string | null;
  onAirAt: string | null;
  seatsOpen: number;
  queueSize: number;
  /** A compra de partidas não tem lotação: a página e os overlays não mostram contagem de vagas nem esgotado. */
  semLimite: boolean;
  seatsPerMatch: number;
  youtubeVideoId: string | null;
  matchesDone: number;
}

/** As partidas à venda: o preço de uma e, a partir de volumeMin no mesmo pedido, o preço de cada uma. */
export interface PublicOffer {
  priceCents: number;
  volumeMin: number | null;
  volumePriceCents: number | null;
  mode: "partidas";
}

/** O que a página e os overlays leem: nome público e números, nada que identifique a pessoa além do nome. */
export interface PublicQueue {
  live: PublicLive | null;
  /** Null = as partidas não estão à venda, e o overlay não chama para comprar. */
  offer: PublicOffer | null;
  party: PublicEntry[];
  queue: PublicQueuedEntry[];
  updatedAt: string;
}

/** Quem tem saldo está na fila ou na party; sem saldo, o resultado ("concluido" ou "removido"). */
export type MyEntryState = "aguardando" | "na_party" | "concluido" | "removido";

/** Por que a compra saiu da fila de vez: a pessoa saiu, o PPA tirou (vaga do dia antiga), ou o pedido foi cancelado ou reembolsado. */
export type QueueExit = "saiu" | "tirado" | "cancelado";

export function toQueueExit(value: string | null): QueueExit | null {
  return value === "saiu" || value === "tirado" || value === "cancelado" ? value : null;
}

export interface MyQueueEntry {
  /** A reserva que representa a pessoa: a que está na party ou, esperando, a que entrou primeiro. */
  id: string;
  state: MyEntryState;
  position: number | null;
  matchesUntilTurn: number | null;
  /** Somadas as compras do mesmo estado: o saldo é matches - played. */
  matches: number;
  played: number;
  noShows: number;
  calledAt: string | null;
  exit: QueueExit | null;
  source?: QueueSource;
}

export interface MyPendingOrder {
  id: string;
  method: "pix" | "cartao";
  quantity: number;
  amountCents: number;
  /** E-mail do próprio comprador: o formulário de cartão já vem preenchido. */
  email: string | null;
  pix: { copiaECola: string; qrDataUrl: string | null; expiresAt: string | null } | null;
}

export interface MyQueue {
  entries: MyQueueEntry[];
  pending: MyPendingOrder | null;
}

/** O que a página da fila recebe a cada consulta: a fila pública e, com login, a vez da pessoa. */
export interface QueueView {
  queue: PublicQueue;
  mine: MyQueue | null;
}

export interface PublicIdentity {
  name: string;
  avatarUrl: string | null;
}

/** Saldo: partidas compradas que ainda não foram jogadas. */
export const remainingMatches = (entry: Pick<QueueEntry, "matches" | "played">): number => Math.max(0, entry.matches - entry.played);

const time = (iso: string | null): number => (iso ? Date.parse(iso) : 0);
const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
const byQueue = (a: { queuedAt: string; id: string }, b: { queuedAt: string; id: string }): number =>
  time(a.queuedAt) - time(b.queuedAt) || a.id.localeCompare(b.id);

/**
 * Uma linha por pessoa: quem comprou mais de uma vez tem o saldo somado, e a reserva que a representa
 * é a que está na party ou, esperando, a que entrou primeiro (a que party_fila_chamar chama).
 */
export function aggregateByPerson(entries: readonly QueueEntry[]): QueueEntry[] {
  const groups = new Map<string, QueueEntry[]>();
  const out: QueueEntry[] = [];
  for (const e of entries) {
    if (!e.userId) out.push(e);
    else groups.set(e.userId, [...(groups.get(e.userId) ?? []), e]);
  }
  for (const list of groups.values()) {
    const lead = list.find((e) => e.state === "na_party") ?? [...list].sort(byQueue)[0];
    if (lead) out.push({ ...lead, matches: sum(list.map((e) => e.matches)), played: sum(list.map((e) => e.played)) });
  }
  return out;
}

/** Quem nunca esteve na party do PPA vem antes de todos no revezamento. */
const turnTime = (entry: QueueEntry): number => (entry.lastTurnAt ? Date.parse(entry.lastTurnAt) : Number.NEGATIVE_INFINITY);

/**
 * A party primeiro (na ordem em que o PPA chamou), depois a fila pelo revezamento: a última vez na
 * party do PPA, quem nunca jogou na frente, e o empate pela hora em que entrou (party_fila_chamar faz igual).
 */
export function orderEntries(entries: readonly QueueEntry[]): QueueEntry[] {
  const party = entries
    .filter((e) => e.state === "na_party")
    .sort((a, b) => time(a.calledAt) - time(b.calledAt) || time(a.queuedAt) - time(b.queuedAt));
  const waiting = entries
    .filter((e) => e.state === "aguardando")
    .sort((a, b) => turnTime(a) - turnTime(b) || time(a.queuedAt) - time(b.queuedAt) || a.id.localeCompare(b.id));
  return [...party, ...waiting];
}

/**
 * Partidas até cada pessoa da fila entrar na party, simulando partida a partida: quem está na
 * party joga, quem completa as partidas sai, e os lugares livres vão para a fila na ordem.
 */
export function matchesUntilTurn(partyRemaining: readonly number[], waitingMatches: readonly number[], seatsPerMatch: number): number[] {
  const seats = Math.max(1, Math.floor(seatsPerMatch));
  let party = partyRemaining.filter((n) => n > 0);
  const result: number[] = [];
  let next = 0;
  let played = 0;
  const fill = () => {
    while (party.length < seats && next < waitingMatches.length) {
      result.push(played);
      party.push(Math.max(1, waitingMatches[next] ?? 1));
      next += 1;
    }
  };
  fill();
  while (next < waitingMatches.length) {
    party = party.map((n) => n - 1).filter((n) => n > 0);
    played += 1;
    fill();
  }
  return result;
}

/** Vagas que ainda cabem na fila da live (só a vaga do dia antiga ocupa, desde a migration 203). */
export function seatsOpen(live: Pick<QueueLive, "queueSize" | "occupied"> | null): number {
  return live ? Math.max(0, live.queueSize - live.occupied) : 0;
}

/** Lugares livres da party, do jeito que a página e os overlays mostram (o mesmo número nos dois). */
export interface PartySeatsView {
  /** Lugares sem ninguém na party agora. */
  free: number;
  /** Livres que a fila já tem dono: quem está com a vez (0 partidas até entrar). */
  reserved: number;
  /** Livres à venda: a compra de partidas não tem lotação. */
  forSale: number;
  /** Livres fora de venda (só sem oferta). */
  closed: number;
}

export function partySeatsView(queue: PublicQueue): PartySeatsView {
  const seats = Math.min(4, Math.max(1, queue.live?.seatsPerMatch ?? 4));
  const free = Math.max(0, seats - queue.party.length);
  const reserved = Math.min(free, queue.queue.filter((e) => e.matchesUntilTurn === 0).length);
  const forSale = queue.offer ? free - reserved : 0;
  return { free, reserved, forSale, closed: free - reserved - forSale };
}

/**
 * Posição (1 = o próximo a ser chamado) e partidas até a vez de cada um que espera. Todo mundo reveza:
 * depois de cada partida, quem tem saldo cede o lugar a quem espera (party_fila_revezar), então cada
 * lugar da party abre a cada partida.
 */
export function queuePositions(snapshot: QueueSnapshot): Map<string, { position: number; matchesUntilTurn: number }> {
  const party = snapshot.entries.filter((e) => e.state === "na_party");
  const waiting = snapshot.entries.filter((e) => e.state === "aguardando");
  const turns = matchesUntilTurn(party.map(() => 1), waiting.map(() => 1), snapshot.live?.seatsPerMatch ?? 4);
  return new Map(waiting.map((e, i) => [e.id, { position: i + 1, matchesUntilTurn: turns[i] ?? 0 }]));
}

export interface MyBookingRow {
  id: string;
  state: MyEntryState;
  matches: number;
  played: number;
  noShows: number;
  calledAt: string | null;
  queuedAt: string;
  exit: QueueExit | null;
  source: QueueSource;
}

const fromRows = (lead: MyBookingRow, rows: readonly MyBookingRow[], position: { position: number; matchesUntilTurn: number } | undefined): MyQueueEntry => ({
  id: lead.id,
  state: lead.state,
  position: position?.position ?? null,
  matchesUntilTurn: position?.matchesUntilTurn ?? null,
  matches: sum(rows.map((r) => r.matches)),
  played: sum(rows.map((r) => r.played)),
  noShows: sum(rows.map((r) => r.noShows)),
  calledAt: lead.calledAt,
  exit: lead.exit,
  source: lead.source,
});

/**
 * A vez de quem está logado num cartão só: na party ou na fila (com o saldo somado das compras), fora
 * da fila com saldo guardado, ou o resultado mais recente (saldo acabou, pedido cancelado).
 */
export function summarizeMine(rows: readonly MyBookingRow[], positions: ReadonlyMap<string, { position: number; matchesUntilTurn: number }>): MyQueueEntry[] {
  const active = rows.filter((r) => r.state === "na_party" || r.state === "aguardando");
  const lead = active.find((r) => r.state === "na_party") ?? [...active].sort(byQueue)[0];
  if (lead) return [fromRows(lead, active, positions.get(lead.id))];
  const last = [...rows].sort(byQueue).at(-1);
  return last ? [fromRows(last, [last], undefined)] : [];
}

const FALLBACK_NAME = "Jogador";

/** JSON público da fila: o nome sai da identidade pública, e o id de usuário nunca sai do servidor. */
export function toPublicQueue(
  snapshot: QueueSnapshot,
  identity: (userId: string | null) => PublicIdentity | undefined,
  now = new Date(),
  isMember: (userId: string | null) => boolean = () => false,
  offer: PublicOffer | null = null,
  lastPurchase: (userId: string | null) => LastPurchase | undefined = () => undefined
): PublicQueue {
  const positions = queuePositions(snapshot);
  const publicEntry = (e: QueueEntry): PublicEntry => {
    const who = identity(e.userId);
    const compra = lastPurchase(e.userId);
    return {
      id: e.id, name: who?.name || FALLBACK_NAME, avatarUrl: who?.avatarUrl ?? null, battlepass: isMember(e.userId), playedToday: e.playedToday ?? 0,
      lastPurchaseMatches: compra?.matches ?? null, lastPurchaseAt: compra?.at ?? null,
    };
  };
  const live = snapshot.live;
  return {
    live: live
      ? {
          status: live.status,
          startsAt: live.status === "fila" ? null : live.startsAt,
          onAirAt: live.onAirAt,
          seatsOpen: seatsOpen(live),
          queueSize: live.queueSize,
          semLimite: true,
          seatsPerMatch: live.seatsPerMatch,
          youtubeVideoId: live.youtubeVideoId,
          matchesDone: live.matchesDone,
        }
      : null,
    offer,
    party: snapshot.entries.filter((e) => e.state === "na_party").map(publicEntry),
    queue: snapshot.entries
      .filter((e) => e.state === "aguardando")
      .map((e) => ({ ...publicEntry(e), ...(positions.get(e.id) ?? { position: 0, matchesUntilTurn: 0 }) })),
    updatedAt: now.toISOString(),
  };
}
