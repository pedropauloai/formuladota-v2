// Partidas do topo: o guia da STRATZ aponta os jogadores de Divino e Imortal que acabaram de ganhar bem com o
// herói na função, e uma segunda consulta traz as partidas recentes deles com o herói, vitórias e derrotas. É a
// amostra das partidas do topo da ficha e da ordem das habilidades (top.ts). Lógica pura.
// Medido em 02/12/2026: com 8 contas a consulta passa no limite de complexidade da STRATZ (10 contas: 325 mil
// contra 310 mil) e leva 0,6 s; o guia devolve no máximo 10 partidas, sem paginar.

/** O guia devolve no máximo 10 partidas por pedido. */
export const RECENT_TAKE = 10;
/** Contas por consulta: com 10 a STRATZ recusa por complexidade. */
export const TOP_PLAYERS = 8;
/** Partidas mais novas de cada conta com o herói na função. */
export const TOP_TAKE = 20;
/** Partidas guardadas por combinação (as mais novas do patch): a amostra cresce a cada busca. */
export const MAX_STORED = 100;
/** Medalha mínima da partida para contar como do topo (70 = Divino sem estrela). */
export const MIN_TOP_RANK = 70;
/** Pontos de habilidade guardados por partida: a ficha usa os 10 primeiros. */
const SKILLS_KEPT = 10;
// Turbo, Ability Draft e afins compram e sobem diferente: só os modos do jogo normal entram.
const NORMAL_MODES = new Set(["ALL_PICK", "ALL_PICK_RANKED", "CAPTAINS_MODE", "CAPTAINS_DRAFT", "RANDOM_DRAFT", "SINGLE_DRAFT"]);

export interface GuideRef {
  matchId: number;
  steamAccountId: number;
  /** Quando a STRATZ registrou o guia, em segundos. */
  at: number;
}

export interface RecentMatch {
  id: number;
  /** Começo da partida, em segundos. */
  at: number;
  /** Medalha média da partida (80 = Imortal, 74 = Divino 4); null quando a STRATZ não dá. */
  rank: number | null;
  won: boolean;
  kills: number;
  deaths: number;
  assists: number;
  imp: number | null;
  durationSeconds: number;
  /** Os 6 itens do fim, com o minuto da primeira compra de cada um (null se a compra não veio). */
  items: Array<[number, number | null]>;
  /** Habilidades na ordem em que subiram (talentos incluídos), até o 10º ponto. */
  skills: number[];
  /** Nome do profissional, só quando a conta é de profissional e não é anônima. */
  pro: string | null;
  /** A vitória do guia, que trouxe o jogador para a amostra: fica fora da conta da ordem que mais vence. */
  guide?: boolean;
}

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const rec = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const list = (v: unknown): Row[] => (Array.isArray(v) ? v.flatMap((x) => (rec(x) ? [x as Row] : [])) : []);

export function guideQuery(heroId: number, position: number): string {
  return `{ heroStats { guide(heroId: ${heroId}, positionId: POSITION_${position}, take: ${RECENT_TAKE}) { heroId guides { matchId steamAccountId createdDateTime } } } }`;
}

/** As partidas do guia do herói, da mais nova para a mais velha, sem repetir partida. */
export function guideRefs(raw: unknown, heroId: number): GuideRef[] {
  const heroStats = rec(rec(rec(raw)?.data)?.heroStats);
  const mine = list(heroStats?.guide).find((g) => num(g.heroId) === heroId);
  const seen = new Set<number>();
  return list(mine?.guides)
    .map((g) => ({ matchId: num(g.matchId), steamAccountId: num(g.steamAccountId), at: num(g.createdDateTime) }))
    .filter((g) => g.matchId > 0 && g.steamAccountId > 0 && !seen.has(g.matchId) && !!seen.add(g.matchId))
    .sort((a, b) => b.at - a.at);
}

/** As contas do guia, sem repetir, da que ganhou mais recente para a mais antiga. */
export function topAccounts(refs: GuideRef[], max = TOP_PLAYERS): number[] {
  return [...new Set([...refs].sort((a, b) => b.at - a.at).map((r) => r.steamAccountId))].slice(0, max);
}

const MATCH_FIELDS =
  "id durationSeconds startDateTime rank gameMode players(steamAccountId: __CONTA__) { heroId isVictory kills deaths assists imp " +
  "item0Id item1Id item2Id item3Id item4Id item5Id abilities { abilityId } stats { itemPurchases { itemId time } } " +
  "steamAccount { isAnonymous proSteamAccount { name } } }";

/** Uma consulta: as partidas recentes de cada conta com o herói na função, desde o começo do patch. */
export function topMatchesQuery(accounts: number[], heroId: number, position: number, sinceSeconds: number): string {
  const request = `{heroIds: [${heroId}], positionIds: [POSITION_${position}], startDateTime: ${sinceSeconds}, take: ${TOP_TAKE}}`;
  const parts = accounts
    .slice(0, TOP_PLAYERS)
    .map((account, i) => `p${i}: player(steamAccountId: ${account}) { matches(request: ${request}) { ${MATCH_FIELDS.replace("__CONTA__", String(account))} } }`);
  return `{ ${parts.join(" ")} }`;
}

/** Minuto da primeira compra de cada item (compra antes da corneta conta como minuto 0). */
export function firstPurchaseMinutes(purchases: unknown): Map<number, number> {
  const out = new Map<number, number>();
  for (const p of list(purchases)) {
    const id = num(p.itemId);
    const minute = Math.max(0, Math.floor(num(p.time) / 60));
    if (id > 0 && !out.has(id)) out.set(id, minute);
  }
  return out;
}

function proName(account: Row | null): string | null {
  if (!account || account.isAnonymous !== false) return null;
  const name = rec(account.proSteamAccount)?.name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

function toRecent(match: Row, player: Row, guide: boolean): RecentMatch {
  const bought = firstPurchaseMinutes(rec(player.stats)?.itemPurchases);
  const finalItems = [0, 1, 2, 3, 4, 5].map((i) => num(player[`item${i}Id`])).filter((id) => id > 0);
  return {
    id: num(match.id),
    at: num(match.startDateTime),
    rank: typeof match.rank === "number" ? match.rank : null,
    won: player.isVictory === true,
    kills: num(player.kills),
    deaths: num(player.deaths),
    assists: num(player.assists),
    imp: typeof player.imp === "number" ? player.imp : null,
    durationSeconds: num(match.durationSeconds),
    items: finalItems.map((id): [number, number | null] => [id, bought.get(id) ?? null]),
    skills: list(player.abilities)
      .map((a) => num(a.abilityId))
      .filter((id) => id > 0)
      .slice(0, SKILLS_KEPT),
    pro: proName(rec(player.steamAccount)),
    guide,
  };
}

/** Só partida do jogo normal, de Divino para cima (ou sem medalha conhecida) e com o herói pedido. */
function isTopMatch(match: Row, player: Row | undefined, heroId: number): player is Row {
  const rank = typeof match.rank === "number" ? match.rank : null;
  return !!player && num(player.heroId) === heroId && NORMAL_MODES.has(String(match.gameMode)) && (rank === null || rank >= MIN_TOP_RANK);
}

/** As partidas de todas as contas da resposta, da mais nova para a mais velha, sem repetir partida. */
export function parseTopMatches(raw: unknown, heroId: number, guideIds: ReadonlySet<number>): RecentMatch[] {
  const data = rec(rec(raw)?.data);
  const byId = new Map<number, RecentMatch>();
  for (const alias of Object.values(data ?? {})) {
    for (const match of list(rec(alias)?.matches)) {
      const player = list(match.players)[0];
      if (num(match.id) <= 0 || byId.has(num(match.id)) || !isTopMatch(match, player, heroId)) continue;
      byId.set(num(match.id), toRecent(match, player, guideIds.has(num(match.id))));
    }
  }
  return [...byId.values()].sort((a, b) => b.at - a.at);
}

/** A partida guardada no banco tem o formato da ficha (a de antes, só de vitórias do guia, também serve). */
export function isRecentMatch(value: unknown): value is RecentMatch {
  const o = value as Record<string, unknown> | null;
  return !!o && typeof o.id === "number" && typeof o.won === "boolean" && Array.isArray(o.items) && Array.isArray(o.skills);
}

/** Guardada já com a marca do guia: a de antes (só vitórias do guia, sem a marca) sai na primeira junção. */
function isMarked(value: unknown): value is RecentMatch {
  return isRecentMatch(value) && typeof value.guide === "boolean";
}

/** O que fica guardado: as já guardadas e as novas, sem repetir, só do patch e as mais novas até o limite. */
export function mergeTopMatches(stored: unknown[], fresh: RecentMatch[], sinceSeconds: number, max = MAX_STORED): RecentMatch[] {
  const byId = new Map<number, RecentMatch>();
  for (const m of stored.filter(isMarked)) byId.set(m.id, m);
  for (const m of fresh) {
    const before = byId.get(m.id);
    byId.set(m.id, { ...m, guide: m.guide === true || before?.guide === true });
  }
  return [...byId.values()]
    .filter((m) => m.at >= sinceSeconds)
    .sort((a, b) => b.at - a.at)
    .slice(0, max);
}
