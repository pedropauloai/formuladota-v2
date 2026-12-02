// A build do topo na ficha do herói, no molde do Dota2ProTracker: o caminho de itens na ordem da compra (da build
// de Divino e Imortal da STRATZ) e a ordem das habilidades dos 10 primeiros pontos, a mais jogada e a que mais
// vence, tiradas das partidas recentes dos jogadores do topo (recent.ts). Lógica pura.
// A que mais vence usa a vitória ajustada (300 partidas puxando para a média), sem a vitória do guia: foi ela que
// trouxe o jogador, e com ela a sequência de quem joga pouco o herói venceria por sorte de seleção.

import { adjustedWinRate, winRate } from "../meta/scoring";
import type { HeroBuild } from "./assemble";
import type { ItemStat } from "./assemble-items";
import type { RecentMatch } from "./recent";
import { MIN_RECENT_MATCHES } from "./sample";

export const ORDER_LENGTH = 10;
/** A mais jogada precisa se repetir; a que mais vence, ter 5 partidas ou mais fora do guia. */
export const MIN_ORDER_REPEAT = 2;
export const MIN_ORDER_WIN = 5;

export interface SkillOrder {
  skills: number[];
  matches: number;
  wins: number;
}

export interface SkillOrders {
  /** A sequência que mais se repete (partidas e vitórias de toda a amostra). */
  played: SkillOrder | null;
  /** A de maior vitória ajustada (partidas e vitórias sem as do guia). */
  wins: SkillOrder | null;
  /** Partidas com 10 pontos ou mais, as que entram na conta. */
  total: number;
}

interface Tally {
  skills: number[];
  matches: number;
  wins: number;
  open: { matches: number; wins: number };
  newest: number;
}

function tallies(matches: RecentMatch[], length: number): Tally[] {
  const byKey = new Map<string, Tally>();
  for (const m of matches) {
    if (m.skills.length < length) continue;
    const skills = m.skills.slice(0, length);
    const cur = byKey.get(skills.join(",")) ?? { skills, matches: 0, wins: 0, open: { matches: 0, wins: 0 }, newest: 0 };
    cur.matches += 1;
    cur.wins += m.won ? 1 : 0;
    if (!m.guide) {
      cur.open.matches += 1;
      cur.open.wins += m.won ? 1 : 0;
    }
    cur.newest = Math.max(cur.newest, m.at);
    byKey.set(skills.join(","), cur);
  }
  return [...byKey.values()];
}

/** A mais jogada e a que mais vence dos `length` primeiros pontos; no empate, a da partida mais nova. */
export function skillOrders(matches: RecentMatch[], length = ORDER_LENGTH): SkillOrders {
  const all = tallies(matches, length);
  const total = all.reduce((s, t) => s + t.matches, 0);
  const played = [...all].sort((a, b) => b.matches - a.matches || b.newest - a.newest)[0];
  const openMatches = all.reduce((s, t) => s + t.open.matches, 0);
  const meanPct = winRate(
    all.reduce((s, t) => s + t.open.wins, 0),
    openMatches
  );
  const score = (t: Tally) => adjustedWinRate(t.open.wins, t.open.matches, meanPct);
  const wins = all
    .filter((t) => t.open.matches >= MIN_ORDER_WIN)
    .sort((a, b) => score(b) - score(a) || b.open.matches - a.open.matches || b.newest - a.newest)[0];
  return {
    played: played && played.matches >= MIN_ORDER_REPEAT ? { skills: played.skills, matches: played.matches, wins: played.wins } : null,
    wins: wins ? { skills: wins.skills, matches: wins.open.matches, wins: wins.open.wins } : null,
    total,
  };
}

/** O que a ficha mostra: as partidas do patch atual, da mais nova para a mais velha, e a ordem das habilidades. */
export function topForPage(matches: RecentMatch[], sinceSeconds: number, limit: number): { matches: RecentMatch[]; orders: SkillOrders | null } {
  const kept = matches.filter((m) => m.at >= sinceSeconds).sort((a, b) => b.at - a.at);
  if (kept.length < MIN_RECENT_MATCHES) return { matches: [], orders: null };
  return { matches: kept.slice(0, limit), orders: skillOrders(kept) };
}

/** Passos mínimos do caminho de itens: herói de poucos itens da maioria (suporte) completa com os mais comprados. */
export const MIN_PATH = 4;
/** Item que completa o caminho: comprado em 25% ou mais das partidas. */
export const PATH_FILL_SHARE = 0.25;

/**
 * O caminho de itens da build: os comprados em mais da metade das partidas (o núcleo, com a borda dourada) e, se
 * forem menos de 4, os mais comprados depois deles (25% ou mais), tudo na ordem do minuto mediano da compra.
 */
export function itemPath(build: HeroBuild): ItemStat[] {
  const all = [...build.phases.comeco, ...build.phases.meio, ...build.phases.fim];
  const core = all.filter((i) => i.core);
  const fill = all
    .filter((i) => !i.core && i.share >= PATH_FILL_SHARE)
    .sort((a, b) => b.share - a.share)
    .slice(0, Math.max(0, MIN_PATH - core.length));
  return [...core, ...fill].sort((a, b) => a.minute - b.minute || b.share - a.share);
}
