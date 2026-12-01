// As paradas no box de um jogador (o método da corrida de patrimônio): cada morte custa o ouro perdido, o ouro que
// o inimigo ganhou e o farm que ele deixou de fazer enquanto estava fora.

import type { DeathStop, TimelineData } from "./types";

export interface BoxSummary {
  stops: number;
  /** Segundos fora somando todas as mortes com tempo conhecido. */
  timeOut: number;
  goldLost: number;
  goldFed: number;
  missedFarm: number;
  /** null quando a partida não traz o preço das mortes. */
  price: number | null;
}

export function stopsOf(data: TimelineData, player: number, until = Infinity): DeathStop[] {
  return data.deaths.filter((d) => d.victim === player && d.t <= until);
}

export function boxSummary(stops: readonly DeathStop[]): BoxSummary {
  const sum = (pick: (d: DeathStop) => number | null) => stops.reduce((acc, d) => acc + (pick(d) ?? 0), 0);
  const priced = stops.length > 0 && stops.every((d) => d.price !== null);
  return {
    stops: stops.length,
    timeOut: sum((d) => d.timeDead),
    goldLost: sum((d) => d.goldLost),
    goldFed: sum((d) => d.goldFed),
    missedFarm: sum((d) => d.missedFarm),
    price: priced ? sum((d) => d.price) : null,
  };
}

/** A parada mais cara do jogador; null sem preço. */
export function priciestStop(stops: readonly DeathStop[]): DeathStop | null {
  return stops.reduce<DeathStop | null>((best, d) => (d.price !== null && (best === null || d.price > (best.price ?? 0)) ? d : best), null);
}
