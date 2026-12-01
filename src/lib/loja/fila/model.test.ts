import { describe, expect, it } from "vitest";
import {
  aggregateByPerson,
  matchesUntilTurn,
  orderEntries,
  partySeatsView,
  queuePositions,
  remainingMatches,
  seatsOpen,
  summarizeMine,
  toPublicQueue,
  type MyBookingRow,
  type PublicOffer,
  type PublicQueue,
  type QueueEntry,
  type QueueSnapshot,
} from "./model";

const entry = (id: string, over: Partial<QueueEntry> = {}): QueueEntry => ({
  id,
  userId: `user-${id}`,
  state: "aguardando",
  matches: 1,
  played: 0,
  queuedAt: "2026-11-19T16:00:00.000Z",
  calledAt: null,
  ...over,
});

const live = {
  id: "live-1",
  status: "ao_vivo" as const,
  startsAt: "2026-11-19T16:00:00.000Z",
  onAirAt: "2026-11-19T16:00:00.000Z",
  queueSize: 8,
  seatsPerMatch: 4,
  occupied: 5,
  youtubeVideoId: null,
  matchesDone: 0,
};

describe("matchesUntilTurn", () => {
  it("com lugar livre na party, quem espera entra já (0 partidas)", () => {
    expect(matchesUntilTurn([1, 1], [1, 1], 4)).toEqual([0, 0]);
  });

  it("party cheia: cada partida jogada abre os lugares de quem terminou", () => {
    // 4 na party com 1 partida cada: depois de 1 partida os 4 saem e os próximos 4 entram.
    expect(matchesUntilTurn([1, 1, 1, 1], [1, 1, 1, 1, 1], 4)).toEqual([1, 1, 1, 1, 2]);
  });

  it("quem comprou várias partidas segura o lugar por mais tempo", () => {
    // Party de 1 lugar: a primeira pessoa tem 3 partidas pela frente, a segunda espera as 3.
    expect(matchesUntilTurn([3], [2, 1], 1)).toEqual([3, 5]);
  });

  it("party vazia e fila vazia não travam", () => {
    expect(matchesUntilTurn([], [], 4)).toEqual([]);
    expect(matchesUntilTurn([], [5], 4)).toEqual([0]);
  });
});

describe("orderEntries", () => {
  it("party primeiro na ordem da chamada, depois a fila na ordem do pagamento", () => {
    const ordered = orderEntries([
      entry("c", { queuedAt: "2026-11-19T16:03:00.000Z" }),
      entry("p2", { state: "na_party", calledAt: "2026-11-19T16:10:00.000Z" }),
      entry("a", { queuedAt: "2026-11-19T16:01:00.000Z" }),
      entry("p1", { state: "na_party", calledAt: "2026-11-19T16:05:00.000Z" }),
      entry("b", { queuedAt: "2026-11-19T16:02:00.000Z" }),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(["p1", "p2", "a", "b", "c"]);
  });

  it("compara a hora como hora, não como texto (frações de segundo de tamanhos diferentes)", () => {
    const ordered = orderEntries([entry("tarde", { queuedAt: "2026-11-19T16:00:00.5+00:00" }), entry("cedo", { queuedAt: "2026-11-19T16:00:00.12+00:00" })]);
    expect(ordered.map((e) => e.id)).toEqual(["cedo", "tarde"]);
  });
});

describe("posições e vagas", () => {
  it("numera quem espera a partir de 1; com saldo ou não, cada um cede o lugar depois da partida", () => {
    const snapshot: QueueSnapshot = {
      live: { ...live, seatsPerMatch: 1 },
      entries: [entry("p", { state: "na_party", matches: 2, played: 1 }), entry("a", { matches: 3 }), entry("b")],
    };
    const positions = queuePositions(snapshot);
    expect(positions.get("a")).toEqual({ position: 1, matchesUntilTurn: 1 });
    expect(positions.get("b")).toEqual({ position: 2, matchesUntilTurn: 2 });
  });

  it("vagas abertas = tamanho da fila menos o que ocupa, nunca negativo", () => {
    expect(seatsOpen(live)).toBe(3);
    expect(seatsOpen({ queueSize: 2, occupied: 5 })).toBe(0);
    expect(seatsOpen(null)).toBe(0);
  });
});

describe("toPublicQueue", () => {
  const snapshot: QueueSnapshot = {
    live,
    entries: [entry("p", { state: "na_party", calledAt: "2026-11-19T16:05:00.000Z" }), entry("a", { userId: null })],
  };
  const names = new Map([["user-p", { name: "Fulano", avatarUrl: "https://avatars.steamstatic.com/x.jpg" }]]);
  const queue = toPublicQueue(snapshot, (id) => (id ? names.get(id) : undefined), new Date("2026-11-19T16:30:00.000Z"));

  it("mostra o nome público e a posição", () => {
    expect(queue.party[0]?.name).toBe("Fulano");
    expect(queue.queue[0]).toMatchObject({ id: "a", name: "Jogador", position: 1 });
    expect(queue.live?.seatsOpen).toBe(3);
    expect(queue.updatedAt).toBe("2026-11-19T16:30:00.000Z");
  });

  it("leva as partidas e a hora da última compra paga de cada um, para o aviso de compra no chat da live", () => {
    const ultima = new Map([["user-p", { matches: 3, at: "2026-11-19T16:20:00.000Z" }]]);
    const body = toPublicQueue(snapshot, (id) => (id ? names.get(id) : undefined), new Date("2026-11-19T16:30:00.000Z"), () => false, null, (id) => (id ? ultima.get(id) : undefined));
    expect(body.party[0]).toMatchObject({ lastPurchaseMatches: 3, lastPurchaseAt: "2026-11-19T16:20:00.000Z" });
    expect(body.queue[0]).toMatchObject({ lastPurchaseMatches: null, lastPurchaseAt: null });
  });

  it("não leva id de usuário nem contato para o JSON", () => {
    const json = JSON.stringify(queue);
    expect(json).not.toContain("user-p");
    expect(json).not.toMatch(/userId|email|whatsapp|steam_id/i);
  });

  it("sem live, devolve a fila sem vagas", () => {
    const empty = toPublicQueue({ live: null, entries: [] }, () => undefined);
    expect(empty.live).toBeNull();
    expect(empty.queue).toEqual([]);
  });

  it("fila aberta sem live: vende as vagas e não mostra data de live", () => {
    const open = { ...live, id: "fila", status: "fila" as const, startsAt: "2026-01-01T03:00:00.000Z", onAirAt: null, queueSize: 20, occupied: 3 };
    const body = toPublicQueue({ live: open, entries: [entry("a")] }, () => ({ name: "Ana", avatarUrl: null }));
    expect(body.live?.status).toBe("fila");
    expect(body.live?.startsAt).toBeNull();
    expect(body.live?.seatsOpen).toBe(17);
    expect(body.queue[0]?.position).toBe(1);
  });
});

const OFFER: PublicOffer = { priceCents: 1500, volumeMin: 10, volumePriceCents: 1200, mode: "partidas" };

describe("partySeatsView (lugares livres da party, iguais aos dos overlays)", () => {
  const publicLive = { status: "ao_vivo" as const, startsAt: null, onAirAt: null, queueSize: 8, seatsOpen: 0, semLimite: true, seatsPerMatch: 4, youtubeVideoId: null, matchesDone: 0 };
  const member = (id: string) => ({ id, name: id, avatarUrl: null, battlepass: false, playedToday: 0, lastPurchaseMatches: null, lastPurchaseAt: null });
  const waiting = (id: string, matchesUntilTurn: number, position: number) => ({ ...member(id), position, matchesUntilTurn });
  const queueOf = (party: number, turns: number[], offer: PublicOffer | null = OFFER): PublicQueue => ({
    live: publicLive,
    offer,
    party: Array.from({ length: party }, (_, i) => member(`p${i}`)),
    queue: turns.map((turn, i) => waiting(`q${i}`, turn, i + 1)),
    updatedAt: "2026-11-19T16:00:00.000Z",
  });

  it("lugar livre de quem está com a vez não aparece como vaga", () => {
    // 1 na party, 3 livres; 2 esperando com a vez agora: só 1 lugar à venda.
    expect(partySeatsView(queueOf(1, [0, 0, 1]))).toEqual({ free: 3, reserved: 2, forSale: 1, closed: 0 });
  });

  it("a compra não tem lotação: todo lugar livre sem dono está à venda", () => {
    expect(partySeatsView(queueOf(1, []))).toEqual({ free: 3, reserved: 0, forSale: 3, closed: 0 });
  });

  it("sem partidas à venda, nenhum lugar convida para comprar", () => {
    expect(partySeatsView(queueOf(1, [], null))).toEqual({ free: 3, reserved: 0, forSale: 0, closed: 3 });
  });

  it("party cheia: nenhum lugar livre", () => {
    expect(partySeatsView(queueOf(4, [1, 1]))).toEqual({ free: 0, reserved: 0, forSale: 0, closed: 0 });
  });

  it("fora da live, quem já espera tem dono dos primeiros lugares da próxima party", () => {
    const offAir = { ...queueOf(0, [0, 0]), live: { ...publicLive, status: "fila" as const } };
    expect(partySeatsView(offAir)).toEqual({ free: 4, reserved: 2, forSale: 2, closed: 0 });
  });
});

describe("revezamento (Battlepass, migration 192)", () => {
  it("quem jogou há mais tempo vem primeiro; quem nunca jogou vai na frente de todos", () => {
    const ordered = orderEntries([
      entry("recente", { lastTurnAt: "2026-11-19T15:00:00.000Z", queuedAt: "2026-11-19T10:00:00.000Z" }),
      entry("antigo", { lastTurnAt: "2026-11-17T15:00:00.000Z", queuedAt: "2026-11-19T12:00:00.000Z" }),
      entry("novo", { lastTurnAt: null, queuedAt: "2026-11-19T14:00:00.000Z" }),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(["novo", "antigo", "recente"]);
  });

  it("empate no revezamento: quem entrou antes na fila", () => {
    const ordered = orderEntries([
      entry("b", { queuedAt: "2026-11-19T12:00:00.000Z" }),
      entry("a", { queuedAt: "2026-11-19T11:00:00.000Z" }),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("a party continua na ordem da chamada, sem revezamento", () => {
    const ordered = orderEntries([
      entry("p2", { state: "na_party", calledAt: "2026-11-19T16:05:00.000Z", lastTurnAt: null }),
      entry("p1", { state: "na_party", calledAt: "2026-11-19T16:01:00.000Z", lastTurnAt: "2026-11-19T15:00:00.000Z" }),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(["p1", "p2"]);
  });

  it("o JSON público leva o selo só de quem tem o Battlepass, sem o id de usuário", () => {
    const body = toPublicQueue({ live, entries: [entry("a"), entry("b")] }, () => ({ name: "X", avatarUrl: null }), new Date(), (id) => id === "user-a");
    expect(body.queue.map((e) => e.battlepass)).toEqual([true, false]);
    expect(JSON.stringify(body)).not.toContain("user-a");
  });
});

describe("saldo de partidas (migration 203)", () => {
  it("saldo é o que falta jogar, nunca negativo", () => {
    expect(remainingMatches({ matches: 10, played: 3 })).toBe(7);
    expect(remainingMatches({ matches: 2, played: 5 })).toBe(0);
  });

  it("uma linha por pessoa: as compras somam o saldo, e quem representa é a que está na party", () => {
    const people = aggregateByPerson([
      entry("velha", { userId: "u1", matches: 3, played: 3, state: "na_party" }),
      entry("nova", { userId: "u1", matches: 10, played: 0, queuedAt: "2026-11-20T10:00:00.000Z" }),
      entry("sem-dono", { userId: null }),
    ]);
    expect(people).toHaveLength(2);
    expect(people.find((p) => p.userId === "u1")).toMatchObject({ id: "velha", state: "na_party", matches: 13, played: 3 });
  });

  it("esperando com duas compras, quem representa é a que entrou primeiro (a que o banco chama)", () => {
    const [one] = aggregateByPerson([
      entry("segunda", { userId: "u1", queuedAt: "2026-11-20T10:00:00.000Z" }),
      entry("primeira", { userId: "u1", queuedAt: "2026-11-19T10:00:00.000Z" }),
    ]);
    expect(one).toMatchObject({ id: "primeira", matches: 2 });
  });

  it("revezamento para todos: com saldo grande ou pequeno, cada um cede o lugar a quem espera", () => {
    // Party de 2 com saldo de 10 e de 3; três esperando.
    const snapshot: QueueSnapshot = {
      live: { ...live, seatsPerMatch: 2 },
      entries: [entry("p1", { state: "na_party", matches: 10, played: 4 }), entry("p2", { state: "na_party", matches: 3 }), entry("a", { matches: 10 }), entry("b"), entry("c")],
    };
    const positions = queuePositions(snapshot);
    expect(["a", "b", "c"].map((id) => positions.get(id)?.matchesUntilTurn)).toEqual([1, 1, 2]);
  });

  it("o JSON público leva as partidas de hoje e a oferta, e nunca o saldo comprado de ninguém", () => {
    const body = toPublicQueue(
      { live, entries: [entry("p", { state: "na_party", matches: 20, played: 2, playedToday: 2 }), entry("a", { matches: 10 })] },
      () => ({ name: "X", avatarUrl: null }),
      new Date(),
      () => false,
      OFFER
    );
    expect(body.offer).toEqual(OFFER);
    expect(body.party[0]).toMatchObject({ playedToday: 2 });
    expect(body.queue[0]).toMatchObject({ playedToday: 0 });
    expect(JSON.stringify(body)).not.toMatch(/"matches"|"played"|dayPass/);
  });

  it("a compra de partidas não tem lotação: o JSON avisa a página e os overlays para não contar vagas", () => {
    expect(toPublicQueue({ live: { ...live, queueSize: 8 }, entries: [] }, () => undefined).live?.semLimite).toBe(true);
  });

  it("sem oferta informada, o JSON diz que as partidas não estão à venda", () => {
    expect(toPublicQueue({ live, entries: [] }, () => undefined).offer).toBeNull();
  });
});

describe("summarizeMine (a vez de quem está logado num cartão só)", () => {
  const row = (id: string, over: Partial<MyBookingRow> = {}): MyBookingRow => ({
    id,
    state: "aguardando",
    matches: 1,
    played: 0,
    noShows: 0,
    calledAt: null,
    queuedAt: "2026-11-19T16:00:00.000Z",
    exit: null,
    source: "pedido",
    ...over,
  });

  it("na fila com duas compras: um cartão, o saldo somado e a posição de quem representa", () => {
    const positions = new Map([["a", { position: 2, matchesUntilTurn: 1 }]]);
    const mine = summarizeMine([row("a", { matches: 10, played: 4 }), row("b", { matches: 5, queuedAt: "2026-11-20T16:00:00.000Z" })], positions);
    expect(mine).toEqual([expect.objectContaining({ id: "a", state: "aguardando", position: 2, matches: 15, played: 4 })]);
  });

  it("na party, o cartão é o da compra que está jogando", () => {
    const mine = summarizeMine([row("a", { matches: 2 }), row("p", { state: "na_party", matches: 3, played: 1 })], new Map());
    expect(mine[0]).toMatchObject({ id: "p", state: "na_party", matches: 5, played: 1 });
  });

  it("sem saldo: só o resultado mais recente", () => {
    const mine = summarizeMine([row("a", { state: "concluido", matches: 1, played: 1 }), row("b", { state: "removido", queuedAt: "2026-11-20T16:00:00.000Z" })], new Map());
    expect(mine).toEqual([expect.objectContaining({ id: "b", state: "removido" })]);
  });

  it("nada na fila: nenhum cartão", () => {
    expect(summarizeMine([], new Map())).toEqual([]);
  });
});
