// A reprodução compacta (ReplayView) a partir dos quadros do .detl do 3D:
// quando não há reprodução do STRATZ guardada, os heróis andam no mapa 2D
// com as posições do .detl (as mesmas que o 3D usa). Puro: o .detl já vem
// decodificado (loadMatch); aqui só vira o formato que o HeroLayer lê.
//
// As posições do .detl são unidades do mundo; a reprodução usa células
// (64–192, centro 128) — o inverso de cellToWorld ((célula − 128) × 128),
// verificado nas torres da 9117037027 (backdrop-2d.ts).

import { REPLAY_VIEW_VERSION, type ReplayPlayer, type ReplayView } from "./replay";

/** Os quadros de herói do .detl (MatchData.frames), já decodificados. */
export interface DetlFrames {
  /** Os segundos dos quadros, em ordem (~1 s). */
  t: readonly number[];
  /** Um por herói, na ordem dos slots (0–9). */
  heroes: readonly {
    x: ArrayLike<number>;
    y: ArrayLike<number>;
    alive: ArrayLike<number>;
    level: ArrayLike<number>;
  }[];
}

/** Unidades do mundo → célula do mapa. */
const worldToCell = (v: number) => v / 128 + 128;

/**
 * Os heróis do .detl como ReplayView: uma posição por segundo (só vivo), desde o primeiro quadro do pré-jogo
 * (~90 s antes do 0:00, na fonte) até o fim, os intervalos de morte (vivo = 0) e o segundo de cada nível
 * (dois níveis no mesmo segundo contam os dois). Sem chance de vitória (o .detl não tem). `heroIds` é o heroId
 * de cada slot, na ordem dos jogadores da linha do tempo.
 *
 * O pré-jogo vem junto porque o .detl o tem: as séries já chegam sem delta (loadMatch), com vivo = 1, nível 1
 * e a posição na fonte desde o primeiro quadro — os heróis andam da base para as runas antes do 0:00.
 */
export function detlToReplayView(frames: DetlFrames, heroIds: readonly number[]): ReplayView {
  const { t, heroes } = frames;
  const players: ReplayPlayer[] = [];
  for (let slot = 0; slot < heroes.length; slot++) {
    const s = heroes[slot];
    const heroId = heroIds[slot];
    if (!s || heroId === undefined) continue;
    const pt: number[] = [];
    const px: number[] = [];
    const py: number[] = [];
    for (let i = 0; i < t.length; i++) {
      if ((s.alive[i] ?? 0) !== 1) continue;
      pt.push(t[i] ?? 0);
      px.push(worldToCell(s.x[i] ?? 0));
      py.push(worldToCell(s.y[i] ?? 0));
    }
    const dead: number[] = [];
    let dStart: number | null = null;
    for (let i = 0; i < t.length; i++) {
      if ((s.alive[i] ?? 0) === 0 && dStart === null) dStart = t[i] ?? 0;
      else if ((s.alive[i] ?? 0) === 1 && dStart !== null) {
        dead.push(dStart, t[i] ?? 0);
        dStart = null;
      }
    }
    if (dStart !== null) dead.push(dStart, t[t.length - 1] ?? 0);
    // O nível só sobe: o segundo de cada nível é o primeiro quadro nele.
    const levels: number[] = [];
    let cur = 0;
    for (let i = 0; i < s.level.length; i++) {
      const lv = s.level[i] ?? 0;
      while (cur < lv) {
        cur += 1;
        levels.push(t[i] ?? 0);
      }
    }
    players.push({
      slot,
      heroId,
      t: pt,
      x: px,
      y: py,
      dead,
      levels: levels.length > 0 ? levels : null,
    });
  }
  players.sort((a, b) => a.slot - b.slot);
  return { version: REPLAY_VIEW_VERSION, players, winRates: null };
}
