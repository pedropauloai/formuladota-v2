// A reprodução de uma partida no STRATZ: a posição de cada herói a cada segundo em que ele se mexe e os
// eventos (mortes, abates, runas, buybacks, wards, Roshan, prédios), mais IMP e patrimônio por minuto, o
// segundo de cada nível, resultado das rotas e chance de vitória por minuto. O STRATZ apaga isso entre 30 e 35 dias depois da
// partida, e o cron do site copia antes (stratz-replay-server.ts). Regra pura: o cron e o roteiro de prova
// decidem com isto, e o teste confere sem rede.

/** Muda quando a consulta ganha ou perde campos; vai dentro do arquivo guardado. A 2 trouxe o nível (stats.level). */
export const REPLAY_QUERY_VERSION = 2;

/** A consulta enxuta da pesquisa (uns 0,8 MB e de 7 a 17 s): o STRATZ reconstrói uma partida por chamada. */
export const STRATZ_REPLAY_QUERY = `query Reproducao($id: Long!) {
  match(id: $id) {
    id durationSeconds startDateTime parsedDateTime didRadiantWin
    topLaneOutcome midLaneOutcome bottomLaneOutcome winRates
    playbackData {
      runeEvents { time positionX positionY rune action }
      wardEvents { indexId time positionX positionY fromPlayer wardType action playerDestroyed }
      roshanEvents { time hp x y }
      buildingEvents { time indexId type hp positionX positionY isRadiant }
    }
    players {
      playerSlot heroId position role lane imp award
      playbackData {
        playerUpdatePositionEvents { time x y }
        deathEvents { time attacker positionX positionY goldFed goldLost timeDead
          isWardWalkThrough isBurst isEngagedOnDeath hasHealAvailable isAttemptTpOut isDieBack isTracked isFeed }
        killEvents { time target positionX positionY isSolo isGank isSmoke isInvisible isTpRecently }
        runeEvents { time rune action positionX positionY }
        buyBackEvents { time cost }
      }
      stats { impPerMinute networthPerMinute tripsFountainPerMinute level }
    }
  }
}`;

/** Quantas posições cada jogador tem no arquivo: o resumo gravado em party_match_stratz.positions. */
export type PlayerPositions = {
  player_slot: number;
  hero_id: number | null;
  positions: number;
};

export type ReplayCheck =
  | {
      kind: "completa";
      match: Record<string, unknown>;
      durationSeconds: number;
      players: PlayerPositions[];
      positionsTotal: number;
      /** Erro do GraphQL que veio junto de uma resposta completa (algum campo pode ter vindo vazio). */
      warning: string | null;
    }
  | { kind: "vazia"; reason: string };

/** A cobertura de um jogador: o critério da prova (900 posições e no máximo 5% dos segundos sem posição). */
export type PositionCoverage = PlayerPositions & {
  seconds: number;
  missing: number;
  largestGap: number;
};

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function graphQLErrors(value: unknown): string[] {
  return list(value).flatMap((e) => {
    const message = record(e)?.message;
    return typeof message === "string" && message.length > 0 ? [message] : [];
  });
}

/** Os segundos em que o STRATZ registrou o herói num ponto novo (cada evento traz tempo, x e y). */
export function positionTimes(player: unknown): number[] {
  const events = list(record(record(player)?.playbackData)?.playerUpdatePositionEvents);
  return events.flatMap((e) => {
    const p = record(e);
    const time = finite(p?.time);
    return time !== null && finite(p?.x) !== null && finite(p?.y) !== null ? [time] : [];
  });
}

function playerPositions(player: unknown): PlayerPositions | null {
  const p = record(player);
  const slot = finite(p?.playerSlot);
  if (slot === null) return null;
  return { player_slot: slot, hero_id: finite(p?.heroId), positions: positionTimes(p).length };
}

/** A resposta serve quando é a partida pedida, com a reprodução e as posições dos 10 jogadores. */
export function checkReplay(body: unknown, matchId: number): ReplayCheck {
  const root = record(body);
  const errors = graphQLErrors(root?.errors);
  const empty = (reason: string): ReplayCheck => ({
    kind: "vazia",
    reason: errors.length > 0 ? `${reason} (GraphQL: ${errors[0]})` : reason,
  });
  const match = record(record(root?.data)?.match);
  if (!match) return empty("o STRATZ não tem a partida");
  if (finite(match.id) !== matchId) return empty("o STRATZ respondeu outra partida");
  // Sem parsedDateTime o STRATZ nunca analisou a partida; com ele e sem a reprodução, ela foi apagada.
  if (match.parsedDateTime === null) return empty("o STRATZ ainda não analisou a partida");
  const duration = finite(match.durationSeconds);
  const players = list(match.players);
  if (duration === null || duration <= 0 || !record(match.playbackData) || players.length !== 10) {
    return empty("a reprodução foi apagada ou ainda está sendo montada");
  }
  const ready = players
    .map(playerPositions)
    .filter((p): p is PlayerPositions => p !== null && p.positions > 0)
    .sort((a, b) => a.player_slot - b.player_slot);
  if (ready.length < 10) return empty(`faltam as posições de ${10 - ready.length} jogador(es)`);
  return {
    kind: "completa",
    match,
    durationSeconds: duration,
    players: ready,
    positionsTotal: ready.reduce((sum, p) => sum + p.positions, 0),
    warning: errors[0] ?? null,
  };
}

/**
 * Segundos da partida (do 0:00 ao fim) que ficam sem posição depois de completar cada segundo com a última
 * posição conhecida, e o maior intervalo sem registro novo (parado, morto ou no fim da partida).
 */
export function positionCoverage(times: readonly number[], durationSeconds: number): { seconds: number; missing: number; largestGap: number } {
  const seconds = Math.max(0, Math.floor(durationSeconds));
  const known = times.filter((t) => Number.isFinite(t) && t <= seconds).sort((a, b) => a - b);
  const first = known[0];
  if (first === undefined) return { seconds, missing: seconds, largestGap: seconds };
  let previous = Math.max(0, first);
  let largestGap = previous;
  for (const time of known) {
    if (time <= previous) continue;
    largestGap = Math.max(largestGap, time - previous);
    previous = time;
  }
  return { seconds, missing: Math.min(seconds, Math.ceil(Math.max(0, first))), largestGap: Math.max(largestGap, seconds - previous) };
}

/** O critério da prova da pesquisa: 900 posições ou mais por jogador e no máximo 5% dos segundos sem posição. */
export const PROVA_MIN_POSICOES = 900;
export const PROVA_MAX_SEM_POSICAO = 0.05;

/** O que reprova a cobertura no critério da prova; lista vazia quando passa. */
export function coverageFailures(coverage: readonly PositionCoverage[]): string[] {
  const failures = coverage.length === 10 ? [] : [`${coverage.length} jogadores em vez de 10`];
  for (const c of coverage) {
    const share = c.seconds > 0 ? c.missing / c.seconds : 1;
    if (c.positions < PROVA_MIN_POSICOES) failures.push(`slot ${c.player_slot}: ${c.positions} posições (mínimo ${PROVA_MIN_POSICOES})`);
    if (share > PROVA_MAX_SEM_POSICAO) failures.push(`slot ${c.player_slot}: ${(share * 100).toFixed(1)}% dos segundos sem posição (máximo 5%)`);
  }
  return failures;
}

/** A cobertura de cada jogador da partida, na ordem dos slots. */
export function coverageByPlayer(match: Record<string, unknown>): PositionCoverage[] {
  const duration = finite(match.durationSeconds) ?? 0;
  return list(match.players)
    .flatMap((player) => {
      const summary = playerPositions(player);
      return summary ? [{ ...summary, ...positionCoverage(positionTimes(player), duration) }] : [];
    })
    .sort((a, b) => a.player_slot - b.player_slot);
}
