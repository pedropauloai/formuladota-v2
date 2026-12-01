// Resumo de uma partida da party do PPA (registrada no painel da fila com o ID) a partir da OpenDota
// /matches/{id}: de que lado a party jogou, se ganhou, o placar e o herói do PPA. Regra pura: o cron
// grava o resumo no cache (store_owner_proof) e a coluna da direita só lê. Testado sem rede.

export interface PartyMatchSummary {
  matchId: number;
  /** Início, em segundos desde 1970 (como o OpenDota manda). */
  startTime: number;
  /** Segundos. */
  duration: number;
  /** null quando nem o PPA nem ninguém da party aparece na partida (perfil privado, smurf sem vínculo). */
  won: boolean | null;
  /** A party jogou pelos Iluminados; null quando não deu para saber o lado. */
  radiant: boolean | null;
  radiantScore: number;
  direScore: number;
  /** O herói do PPA, quando a conta dele está na partida. */
  ppaHeroId: number | null;
  /** Heróis da party nessa partida (o do PPA primeiro); null no resumo antigo do cache, que se refaz. */
  partyHeroIds: number[] | null;
  /**
   * Quem jogou cada herói de partyHeroIds, na mesma ordem: a conta (32 bits) ou null quando joga
   * anônimo. null no resumo de antes do grupo da party, que o cron refaz.
   */
  partyAccounts: (number | null)[] | null;
  /**
   * As contas (32 bits) de quem jogou com o PPA, sem ele e sem as anônimas: o site reconhece quem
   * delas tem conta no FORMULADOTA. null no resumo antigo, gravado antes desta lista.
   */
  teammates: number[] | null;
}

type Player = Record<string, unknown>;

const ANONYMOUS = 4294967295;

const int = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : null);
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
/** Iluminados (slot abaixo de 128) ou Temidos; null sem o slot. */
const radiantSide = (p: Player): boolean | null => {
  const slot = int(p.player_slot);
  return slot === null ? null : slot < 128;
};
/** A conta (32 bits) de quem jogou; null quando joga anônimo. */
const accountOf = (p: Player): number | null => {
  const account = int(p.account_id);
  return account !== null && account > 0 && account !== ANONYMOUS ? account : null;
};

/**
 * A party na partida, o PPA primeiro: do lado dele, o grupo com que ele entrou na fila do Dota
 * (party_id, que pega até quem joga anônimo) e quem o site conhece (a conta do PPA e a Steam de quem
 * ele registrou na fila). Sem o grupo no dado, só quem o site conhece.
 */
function partyOf(players: Player[], anchor: Player, owner: Player | undefined, partyAccountIds: readonly number[]): Player[] {
  const side = radiantSide(anchor);
  const group = int(anchor.party_id);
  const inGroup = (p: Player) => group !== null && int(p.party_id) === group;
  const known = (p: Player) => {
    const account = int(p.account_id);
    return p === owner || (account !== null && partyAccountIds.includes(account));
  };
  return players
    .filter((p) => side !== null && radiantSide(p) === side && (inGroup(p) || known(p)))
    .sort((a, b) => Number(b === owner) - Number(a === owner));
}

/** Com o grupo da fila no dado, o time do PPA é a party; sem ele, todo mundo do lado dele. */
function teammatesOf(players: Player[], anchor: Player, owner: Player | undefined, party: Player[]): number[] {
  const pool = int(anchor.party_id) !== null ? party : players.filter((p) => radiantSide(p) === radiantSide(anchor));
  return pool
    .filter((p) => p !== owner)
    .map(accountOf)
    .filter((a): a is number => a !== null);
}

/**
 * O lado da party sai de qualquer conta em que o PPA joga; sem nenhuma delas na partida, de quem da
 * party aparece nela (a Steam vinculada no site). Sem ninguém conhecido, o resultado fica em aberto.
 */
export function summarizePartyMatch(match: unknown, ownerAccountIds: readonly number[], partyAccountIds: readonly number[]): PartyMatchSummary | null {
  const m = record(match);
  const matchId = int(m?.match_id);
  if (!m || !matchId) return null;
  const players = Array.isArray(m.players) ? m.players.map(record).filter((p): p is Record<string, unknown> => p !== null) : [];
  // A primeira conta da lista que aparece na partida é o PPA: as dele antes das emprestadas.
  const owner = ownerAccountIds.map((id) => players.find((p) => int(p.account_id) === id)).find((p) => p !== undefined);
  const known = owner ?? players.find((p) => partyAccountIds.includes(int(p.account_id) ?? -1));
  const slot = known ? int(known.player_slot) : null;
  const radiantWin = typeof m.radiant_win === "boolean" ? m.radiant_win : null;
  const party = known && slot !== null ? partyOf(players, known, owner, partyAccountIds) : [];
  const withHero = party.filter((p) => (int(p.hero_id) ?? 0) > 0);
  return {
    matchId,
    startTime: int(m.start_time) ?? 0,
    duration: int(m.duration) ?? 0,
    won: slot === null || radiantWin === null ? null : (slot < 128) === radiantWin,
    radiant: slot === null ? null : slot < 128,
    radiantScore: int(m.radiant_score) ?? 0,
    direScore: int(m.dire_score) ?? 0,
    ppaHeroId: owner ? int(owner.hero_id) : null,
    partyHeroIds: withHero.map((p) => int(p.hero_id) ?? 0),
    partyAccounts: withHero.map(accountOf),
    teammates: known && slot !== null ? teammatesOf(players, known, owner, party) : [],
  };
}

/** Quem jogou cada herói, alinhado com os heróis; fora de formato, null (o cron refaz). */
function parseAccounts(value: unknown, heroes: number[] | null): (number | null)[] | null {
  if (!Array.isArray(value) || !heroes || value.length !== heroes.length) return null;
  return value.map(int);
}

/** Resumo já gravado no cache; null quando o formato não serve. */
export function parsePartyMatchSummary(value: unknown): PartyMatchSummary | null {
  const v = record(value);
  const matchId = int(v?.matchId);
  if (!v || !matchId) return null;
  const partyHeroIds = Array.isArray(v.partyHeroIds) ? v.partyHeroIds.map(int).filter((h): h is number => h !== null && h > 0) : null;
  return {
    matchId,
    startTime: int(v.startTime) ?? 0,
    duration: int(v.duration) ?? 0,
    won: typeof v.won === "boolean" ? v.won : null,
    radiant: typeof v.radiant === "boolean" ? v.radiant : null,
    radiantScore: int(v.radiantScore) ?? 0,
    direScore: int(v.direScore) ?? 0,
    ppaHeroId: int(v.ppaHeroId),
    partyHeroIds,
    partyAccounts: parseAccounts(v.partyAccounts, partyHeroIds),
    teammates: Array.isArray(v.teammates) ? v.teammates.map(int).filter((a): a is number => a !== null) : null,
  };
}
