// Os acontecimentos do mapa e da faixa de objetivos na dica de mouse: sentinela, prédio, Tormenta, Roshan com a
// Égide, primeira vítima, batalha entre equipes e o Portal Gêmeo. Puro, como event-tip-parts.ts.

import { clock, roshanAt } from "@/lib/dota/timeline/instant";
import type { DicaEvento, HeroiNoEvento, LinhaEvento, PedacoEvento } from "@/lib/dota/dicas/tipos";
import type { BuildingLife, ObjectiveMark, Team } from "@/lib/dota/timeline/types";
import { dicaVitima, frase, heroiDe, type Contexto } from "./event-tip-parts";

export function dicaSentinela(c: Contexto, indice: number): DicaEvento | null {
  const w = c.data.wards[indice];
  const dono = w ? heroiDe(c.data, w.owner) : null;
  if (!w || !dono) return null;
  const fim = Math.min(w.left, c.data.durationSec);
  const destruidor = heroiDe(c.data, w.killedBy);
  const destino: PedacoEvento[] = destruidor
    ? frase(c.t, "dica.destroyedBy", {}, { hero: destruidor })
    : [c.t(w.left > c.data.durationSec ? "dica.untilEnd" : "dica.expired")];
  return {
    titulo: c.t(w.isObs ? "dica.wardObs" : "dica.wardSen"),
    tempo: c.t("dica.range", { from: clock(w.placed), to: clock(fim) }),
    icone: { item: w.isObs ? "ward_observer" : "ward_sentry" },
    secoes: [[{ frase: frase(c.t, "dica.placedBy", {}, { hero: dono }) }, { rotulo: c.t("dica.lasted"), valor: clock(fim - w.placed) }, { frase: destino }]],
  };
}

const LANE_KEY = { top: "laneTop", mid: "laneMid", bot: "laneBot" } as const;
const SIMBOLO_PREDIO = { tower: "torre", barracks: "quartel", fort: "ancestral" } as const;

function nomeDoPredio(c: Contexto, b: BuildingLife): string {
  const team = c.t(b.team);
  const lane = b.lane ? c.t(LANE_KEY[b.lane]) : "";
  if (b.kind === "fort") return c.t("dica.fort", { team });
  if (b.kind === "barracks") return c.t(b.melee ? "dica.melee" : "dica.ranged", { lane, team });
  return b.tier === 4 ? c.t("dica.towerT4", { team }) : c.t("dica.tower", { tier: b.tier ?? 1, lane, team });
}

/** Qual foi, quem derrubou e quando; a torre é feminina e o quartel e o Ancestral, masculinos. */
export function dicaPredio(c: Contexto, b: BuildingLife): DicaEvento {
  const queda = c.data.objectives.find((o) => o.kind === "building" && o.buildingId === b.id);
  const sufixo = b.kind === "tower" ? "" : "M";
  const quem = queda ? heroiDe(c.data, queda.player) : null;
  let linha: PedacoEvento[] = [];
  if (b.diedAt === null) linha = [c.t("dica.standing")];
  else if (quem) linha = frase(c.t, `dica.downByHero${sufixo}`, {}, { hero: quem });
  else if (queda?.team) linha = [c.t(`dica.downByTeam${sufixo}`, { team: c.t(queda.team) })];
  return {
    titulo: nomeDoPredio(c, b),
    tempo: b.diedAt === null ? null : clock(b.diedAt),
    icone: { simbolo: SIMBOLO_PREDIO[b.kind], time: b.team },
    secoes: linha.length > 0 ? [[{ frase: linha }]] : [],
  };
}

/** "Abatido por Lycan" quando a partida diz quem foi; senão, o time. */
function abatidoPor(c: Contexto, o: ObjectiveMark, chave: "roshan" | "tormentor"): PedacoEvento[] {
  const quem = heroiDe(c.data, o.player);
  if (quem) return frase(c.t, `dica.${chave}ByHero`, {}, { hero: quem });
  return o.team ? [c.t(`dica.${chave}ByTeam`, { team: c.t(o.team) })] : [];
}

function dicaRoshanAbatido(c: Contexto, o: ObjectiveMark): DicaEvento {
  const linhas: LinhaEvento[] = [{ frase: abatidoPor(c, o, "roshan") }];
  const egide = c.data.objectives.find((a) => a.kind === "aegis" && a.t >= o.t && a.t - o.t < 60 && a.player !== null);
  const dono = egide ? heroiDe(c.data, egide.player) : null;
  if (egide && dono) linhas.push({ frase: frase(c.t, "dica.aegisTaken", { time: clock(egide.t) }, { hero: dono }) });
  return { titulo: c.t("dica.roshan"), tempo: clock(o.t), icone: { simbolo: "roshan", time: o.team }, secoes: [linhas] };
}

export function dicaObjetivo(c: Contexto, indice: number): DicaEvento | null {
  const o = c.data.objectives[indice];
  if (!o) return null;
  if (o.kind === "building") {
    const b = c.data.buildings.find((x) => x.id === o.buildingId);
    return b ? dicaPredio(c, b) : null;
  }
  if (o.kind === "roshan") return dicaRoshanAbatido(c, o);
  if (o.kind === "tormentor") {
    return { titulo: c.t("dica.tormentor"), tempo: clock(o.t), icone: { simbolo: "tormenta", time: o.team }, secoes: [[{ frase: abatidoPor(c, o, "tormentor") }]] };
  }
  if (o.kind !== "firstblood") return null;
  const morte = c.data.deaths.find((d) => d.t === o.t && (o.player === null || d.killer === o.player));
  return morte?.killer != null ? dicaVitima(c, morte.killer, morte.t, "dica.firstBlood") : null;
}

export function dicaBatalha(c: Contexto, indice: number): DicaEvento | null {
  const f = c.data.fights[indice];
  if (!f) return null;
  const mortos = (time: Team) => f.deaths.map((d) => heroiDe(c.data, d.victim)).filter((h): h is HeroiNoEvento => h?.time === time);
  const lado = (time: Team): LinhaEvento => ({ time, rotulo: c.t("dica.deathsOf", { team: c.t(time) }), herois: mortos(time), vazio: c.t("dica.noDeaths") });
  const vencedor: Team = f.goldSwing >= 0 ? "radiant" : "dire";
  const ouro = c.t("fightGold", { gold: c.fmt.full(Math.abs(f.goldSwing)), team: c.t(vencedor) });
  return {
    titulo: c.t("dica.teamfight"),
    tempo: c.t("dica.range", { from: clock(f.start), to: clock(f.end) }),
    icone: { simbolo: "batalha", time: vencedor },
    secoes: [[lado("radiant"), lado("dire")], [{ frase: [ouro] }]],
  };
}

/** O Roshan no instante do cursor: vivo, abatido (por quem e quando) ou talvez de volta, e quem está com a Égide. */
export function dicaRoshanNoInstante(c: Contexto, segundo: number): DicaEvento {
  const r = roshanAt(c.data, segundo);
  const morto = c.t("roshanDead", { team: c.t(r.killedBy ?? "radiant"), time: clock(r.killedAt ?? 0) });
  const estado = r.state === "alive" ? c.t("roshanAlive") : r.state === "maybe" ? c.t("roshanMaybe") : morto;
  const linhas: LinhaEvento[] = [{ frase: [estado] }];
  const dono = r.aegis ? heroiDe(c.data, r.aegis.player) : null;
  if (dono) linhas.push({ frase: frase(c.t, "dica.aegisWith", {}, { hero: dono }) });
  return { titulo: c.t("dica.roshan"), tempo: null, icone: { simbolo: "roshan", time: null }, secoes: [linhas] };
}

export function dicaPortal(c: Contexto): DicaEvento {
  return { titulo: c.t("dica.portal"), tempo: null, icone: { simbolo: "portal", time: null }, secoes: [[{ frase: [c.t("dica.portalText")] }]] };
}
