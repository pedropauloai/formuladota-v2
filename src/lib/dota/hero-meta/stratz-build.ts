// A build de uma semana na STRATZ (herói, função e par de medalhas): a consulta, com os confrontos de carona na
// função principal, e a leitura que corta a resposta antes de guardar em dota_hero_week. Lógica pura.
// Armadilhas medidas em 01/12/2026: `stats` sem groupByTime devolve o recorte do minuto 35 (o total é o minuto
// 0); itemFullPurchase corta a célula (item, minuto) com menos de `matchLimit` partidas; itemNeutral volta vazio.

import { stratzPair, type BuildPair } from "./faixas";
import { weekStartSeconds } from "./weeks";

/** Item comprado em menos que isso das partidas não é guardado (nem como situacional). */
export const MIN_ITEM_SHARE = 0.02;

export interface BuildWeekData {
  v: 1;
  matches: number;
  wins: number;
  /** [talento, partidas, vitórias] */
  talents: Array<[number, number, number]>;
  /** [habilidade, nível do herói no primeiro ponto, partidas] */
  firstLevel: Array<[number, number, number]>;
  /** [habilidade, nível do herói em que maximizou, partidas] */
  maxLevel: Array<[number, number, number]>;
  /** [item, cópia (0 é a primeira), dado pelo jogo (1) ou comprado (0), partidas, vitórias] */
  starting: Array<[number, number, number, number, number]>;
  /** [botas, segundo médio da compra, partidas, vitórias] */
  boots: Array<[number, number, number, number]>;
  /** [item, minutos, partidas em cada minuto, vitórias em cada minuto]: a primeira compra, minuto a minuto. */
  items: Array<[number, number[], number[], number[]]>;
  /** [oponente na rota, rotas, vitórias, empates, derrotas] */
  lane: Array<[number, number, number, number, number]>;
}

export interface MatchupWeekData {
  v: 1;
  /** [outro herói, partidas, vitórias deste herói, vantagem da STRATZ em pontos] */
  vs: Array<[number, number, number, number]>;
  with: Array<[number, number, number, number]>;
}

export interface BuildQueryArgs {
  heroId: number;
  position: number;
  pair: BuildPair;
  week: string;
  matchLimit: number;
  withMatchups: boolean;
}

/** Corte da célula (item, minuto): 1 com amostra pequena, até 10 com amostra grande (resposta menor). */
export function matchLimitFor(expectedMatches: number): number {
  return Math.min(10, Math.max(1, Math.round(expectedMatches / 1000)));
}

export function buildWeekQuery(a: BuildQueryArgs): string {
  const scope = `week: ${weekStartSeconds(a.week)}, bracketBasicIds: [${stratzPair(a.pair)}]`;
  const hero = `heroId: ${a.heroId}, ${scope}, positionIds: [POSITION_${a.position}]`;
  const parts = [
    `total: stats(heroIds: [${a.heroId}], ${scope}, positionIds: [POSITION_${a.position}], groupByTime: true, maxTime: 0) { time matchCount winCount }`,
    `talent(${hero}) { abilityId matchCount winCount }`,
    `max: abilityMaxLevel(${hero}) { abilityId level matchCount }`,
    `min: abilityMinLevel(${hero}) { abilityId level matchCount }`,
    `itens: itemFullPurchase(${hero}, matchLimit: ${a.matchLimit}) { itemId instance time matchCount winCount }`,
    `iniciais: itemStartingPurchase(${hero}) { itemId instance wasGiven matchCount winCount }`,
    `botas: itemBootPurchase(${hero}) { itemId timeAverage matchCount winCount }`,
    `rota: laneOutcome(heroId: ${a.heroId}, isWith: false, ${scope}, positionIds: [POSITION_${a.position}]) { heroId2 matchCount winCount drawCount lossCount }`,
  ];
  if (a.withMatchups) {
    parts.push(
      `confrontos: matchUp(heroId: ${a.heroId}, ${scope}, take: 200) { heroId vs { heroId2 matchCount winCount synergy } with { heroId2 matchCount winCount synergy } }`
    );
  }
  return `{ heroStats { ${parts.join(" ")} } }`;
}

type Row = Record<string, unknown>;

function heroStats(raw: unknown): Record<string, unknown> | null {
  const data = (raw as { data?: { heroStats?: unknown } } | null)?.data?.heroStats;
  return data && typeof data === "object" ? (data as Record<string, unknown>) : null;
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((r): r is Row => !!r && typeof r === "object") : [];
}

const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

function tuples<T extends number[]>(value: unknown, keys: string[]): T[] {
  return rows(value)
    .map((r) => keys.map((k) => (typeof r[k] === "boolean" ? (r[k] ? 1 : 0) : num(r[k]))) as T)
    .filter((t) => (t[0] ?? 0) > 0);
}

/** Primeira compra de cada item, minuto a minuto, só dos itens com 2% ou mais das partidas. */
function itemDistributions(value: unknown, matches: number): BuildWeekData["items"] {
  const byItem = new Map<number, Map<number, [number, number]>>();
  for (const r of rows(value)) {
    if (num(r.instance) !== 0 || num(r.matchCount) <= 0) continue;
    const cells = byItem.get(num(r.itemId)) ?? new Map<number, [number, number]>();
    const cell = cells.get(num(r.time)) ?? [0, 0];
    cells.set(num(r.time), [cell[0] + num(r.matchCount), cell[1] + num(r.winCount)]);
    byItem.set(num(r.itemId), cells);
  }
  const out: BuildWeekData["items"] = [];
  for (const [itemId, cells] of byItem) {
    const sorted = [...cells.entries()].sort(([a], [b]) => a - b);
    const total = sorted.reduce((s, [, [n]]) => s + n, 0);
    if (itemId <= 0 || total < Math.max(1, matches * MIN_ITEM_SHARE)) continue;
    out.push([itemId, sorted.map(([m]) => m), sorted.map(([, [n]]) => n), sorted.map(([, [, w]]) => w)]);
  }
  return out.sort((a, b) => sum(b[2]) - sum(a[2]));
}

export const sum = (values: number[]): number => values.reduce((s, v) => s + v, 0);

export function parseBuildWeek(raw: unknown): BuildWeekData | null {
  const stats = heroStats(raw);
  const total = rows(stats?.total).find((r) => num(r.time) === 0);
  const matches = num(total?.matchCount);
  if (!stats || matches <= 0) return null;
  const starting = tuples<BuildWeekData["starting"][number]>(stats.iniciais, ["itemId", "instance", "wasGiven", "matchCount", "winCount"]);
  return {
    v: 1,
    matches,
    wins: num(total?.winCount),
    talents: tuples(stats.talent, ["abilityId", "matchCount", "winCount"]),
    firstLevel: tuples(stats.min, ["abilityId", "level", "matchCount"]),
    maxLevel: tuples(stats.max, ["abilityId", "level", "matchCount"]),
    starting: starting.filter((s) => s[3] >= Math.max(1, matches * MIN_ITEM_SHARE)),
    boots: tuples<BuildWeekData["boots"][number]>(stats.botas, ["itemId", "timeAverage", "matchCount", "winCount"]).map(
      ([id, avg, n, w]) => [id, Math.round(avg), n, w]
    ),
    items: itemDistributions(stats.itens, matches),
    lane: tuples<BuildWeekData["lane"][number]>(stats.rota, ["heroId2", "matchCount", "winCount", "drawCount", "lossCount"]).filter(
      (l) => l[1] > 0
    ),
  };
}

function matchupRows(value: unknown): MatchupWeekData["vs"] {
  return rows(value).flatMap((r): MatchupWeekData["vs"] => {
    const n = num(r.matchCount);
    return num(r.heroId2) > 0 && n > 0 ? [[num(r.heroId2), n, num(r.winCount), num(r.synergy)]] : [];
  });
}

/** O bloco `confrontos` da mesma resposta: o do herói pedido, contra e com cada outro. */
export function parseMatchupWeek(raw: unknown, heroId: number): MatchupWeekData | null {
  const list = rows(heroStats(raw)?.confrontos);
  const mine = list.find((r) => num(r.heroId) === heroId);
  if (!mine) return null;
  const vs = matchupRows(mine.vs);
  const withRows = matchupRows(mine.with);
  return vs.length > 0 || withRows.length > 0 ? { v: 1, vs, with: withRows } : null;
}

const isArrays = (o: Record<string, unknown>, keys: string[]) => keys.every((k) => Array.isArray(o[k]));

/** A semana guardada no banco tem o formato desta versão (a página ignora o que não tiver). */
export function isBuildWeekData(value: unknown): value is BuildWeekData {
  const o = value as Record<string, unknown> | null;
  return (
    !!o &&
    o.v === 1 &&
    typeof o.matches === "number" &&
    typeof o.wins === "number" &&
    isArrays(o, ["talents", "firstLevel", "maxLevel", "starting", "boots", "items", "lane"])
  );
}

export function isMatchupWeekData(value: unknown): value is MatchupWeekData {
  const o = value as Record<string, unknown> | null;
  return !!o && o.v === 1 && isArrays(o, ["vs", "with"]);
}
