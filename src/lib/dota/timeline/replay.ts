// A reprodução compacta que o navegador recebe quando a aba Gráficos abre: por onde cada herói andou, quando esteve
// morto, o segundo de cada nível e a chance de vitória por minuto, tirados do arquivo do STRATZ que o cron guarda
// (stratz-replay-server.ts). Puro: o servidor monta com compactReplay e o navegador confere com parseReplayView.

/** Muda quando o formato muda: vai no endereço da reprodução, que o navegador guarda por um ano. */
export const REPLAY_VIEW_VERSION = 1;

export interface ReplayPlayer {
  slot: number;
  heroId: number;
  /** Cada posição registrada (segundo e célula do mapa), em ordem; o herói fica no ponto até o próximo registro. */
  t: number[];
  x: number[];
  y: number[];
  /** Morto de dead[2i] até dead[2i + 1], em segundos (o STRATZ já conta o buyback e a Aegis no tempo morto). */
  dead: number[];
  /** O segundo em que chegou a cada nível (o primeiro é o nível 1, no pré-jogo); null sem o dado. */
  levels: number[] | null;
}

export interface ReplayView {
  version: number;
  /** Na ordem dos slots, a mesma dos jogadores da linha do tempo. */
  players: ReplayPlayer[];
  /** A chance de vitória dos Iluminados em cada minuto, de 0 a 1 (a conta do STRATZ); null sem o dado. */
  winRates: number[] | null;
}

type Rec = Record<string, unknown>;

const record = (value: unknown): Rec | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : null;
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** As mortes como intervalos [morreu, renasceu), em ordem e sem sobreposição. */
function deadIntervals(playback: Rec | null): number[] {
  const spans = list(playback?.deathEvents)
    .flatMap((e) => {
      const d = record(e);
      const time = finite(d?.time);
      const dead = finite(d?.timeDead);
      return time !== null && dead !== null && dead > 0 ? [[time, time + dead] as const] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  const out: number[] = [];
  for (const [start, end] of spans) {
    const last = out.length - 1;
    if (last > 0 && start <= (out[last] ?? -Infinity)) out[last] = Math.max(out[last] ?? end, end);
    else out.push(start, end);
  }
  return out;
}

const insideDeath = (dead: readonly number[], t: number): boolean => {
  for (let i = 0; i < dead.length; i += 2) if ((dead[i] ?? Infinity) < t && t < (dead[i + 1] ?? -Infinity)) return true;
  return false;
};

/** As posições em ordem, uma por segundo, desde a última antes do 0:00; as de quem está morto saem. */
function positions(playback: Rec | null, dead: readonly number[]): { t: number[]; x: number[]; y: number[] } {
  const bySecond = new Map<number, [number, number]>();
  for (const e of list(playback?.playerUpdatePositionEvents)) {
    const p = record(e);
    const time = finite(p?.time);
    const x = finite(p?.x);
    const y = finite(p?.y);
    if (time !== null && x !== null && y !== null && !insideDeath(dead, time)) bySecond.set(time, [x, y]);
  }
  const times = [...bySecond.keys()].sort((a, b) => a - b);
  const firstAtZero = Math.max(0, times.filter((t) => t <= 0).length - 1);
  const kept = times.slice(firstAtZero);
  return { t: kept, x: kept.map((t) => bySecond.get(t)?.[0] ?? 0), y: kept.map((t) => bySecond.get(t)?.[1] ?? 0) };
}

function compactPlayer(value: unknown): ReplayPlayer | null {
  const p = record(value);
  const slot = finite(p?.playerSlot);
  const heroId = finite(p?.heroId);
  if (slot === null || heroId === null) return null;
  const playback = record(p?.playbackData);
  const dead = deadIntervals(playback);
  const levels = list(record(p?.stats)?.level).flatMap((v) => (finite(v) === null ? [] : [v as number]));
  return { slot, heroId, ...positions(playback, dead), dead, levels: levels.length > 0 ? levels : null };
}

function winRatesOf(value: unknown): number[] | null {
  const rates = list(value).map(finite);
  if (rates.length < 2 || rates.some((r) => r === null || r < 0 || r > 1)) return null;
  return rates.map((r) => Math.round((r ?? 0) * 1000) / 1000);
}

/** A reprodução compacta a partir da partida do arquivo guardado (o objeto match da resposta do STRATZ). */
export function compactReplay(match: Rec): ReplayView {
  const players = list(match.players)
    .map(compactPlayer)
    .filter((p): p is ReplayPlayer => p !== null)
    .sort((a, b) => a.slot - b.slot);
  return { version: REPLAY_VIEW_VERSION, players, winRates: winRatesOf(match.winRates) };
}

const numbers = (value: unknown): number[] | null => {
  if (!Array.isArray(value)) return null;
  return value.every((v) => finite(v) !== null) ? (value as number[]) : null;
};

function parsePlayer(value: unknown): ReplayPlayer | null {
  const p = record(value);
  const slot = finite(p?.slot);
  const heroId = finite(p?.heroId);
  const [t, x, y, dead] = [numbers(p?.t), numbers(p?.x), numbers(p?.y), numbers(p?.dead)];
  if (slot === null || heroId === null || !t || !x || !y || !dead) return null;
  if (x.length !== t.length || y.length !== t.length || dead.length % 2 !== 0) return null;
  const levels = p?.levels === null ? null : numbers(p?.levels);
  if (levels === null && p?.levels !== null) return null;
  return { slot, heroId, t, x, y, dead, levels };
}

/** Confere a resposta do servidor antes de usar; null quando não é a reprodução no formato desta versão. */
export function parseReplayView(value: unknown): ReplayView | null {
  const root = record(value);
  if (!root || root.version !== REPLAY_VIEW_VERSION) return null;
  const players = list(root.players).map(parsePlayer);
  if (players.some((p) => p === null)) return null;
  const winRates = root.winRates === null ? null : numbers(root.winRates);
  if (winRates === null && root.winRates !== null) return null;
  return { version: REPLAY_VIEW_VERSION, players: players as ReplayPlayer[], winRates };
}
