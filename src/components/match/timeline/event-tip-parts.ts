// As peças da dica de acontecimento e os acontecimentos de um herói (vítima, morte, runa, recompra): quem, quando e
// quanto, com os termos do cliente do Dota de cada idioma (linhaTempo.dica). Puro: a caixinha monta com a linha do
// tempo que a aba registrou, e event-tip.test.ts confere com a partida real.

import { clock } from "@/lib/dota/timeline/instant";
import type { DicaEvento, HeroiNoEvento, LinhaEvento, PedacoEvento } from "@/lib/dota/dicas/tipos";
import type { DeathStop, RuneKind, TimelineData } from "@/lib/dota/timeline/types";
import type { T } from "./event-labels";
import type { NumberFormats } from "./format";

export interface Contexto {
  data: TimelineData;
  t: T;
  fmt: NumberFormats;
}

export function heroiDe(data: TimelineData, jogador: number | null): HeroiNoEvento | null {
  const p = jogador === null ? undefined : data.players[jogador];
  return p ? { nome: p.heroName, icone: p.heroIcon, time: p.team } : null;
}

const MARCA = "\u0001";

/** A frase do idioma com os heróis no lugar das variáveis: o rostinho aparece no meio do texto, na ordem do idioma. */
export function frase(t: T, chave: string, valores: Record<string, string | number>, pessoas: Record<string, HeroiNoEvento | string>): PedacoEvento[] {
  const nomes = Object.keys(pessoas);
  const marcadas = Object.fromEntries(nomes.map((nome, i) => [nome, `${MARCA}${i}${MARCA}`]));
  return t(chave, { ...valores, ...marcadas })
    .split(MARCA)
    .flatMap((parte, i): PedacoEvento[] => {
      if (i % 2 === 0) return parte ? [parte] : [];
      const quem = pessoas[nomes[Number(parte)] ?? ""];
      return quem === undefined ? [] : [quem];
    });
}

/** Quem deu o último golpe: o herói, ou a torre, a criatura, o neutro, o Roshan. */
export function quemMatou(c: Contexto, d: DeathStop): HeroiNoEvento | string {
  return heroiDe(c.data, d.killer) ?? c.t(`killer.${d.killerKind}`);
}

/** "Jakiro foi morto(a) por Tinker (+277 de ouro)", com o ouro que a morte deu a quem matou quando a partida tem. */
export function fraseDaMorte(c: Contexto, d: DeathStop, comOuro: boolean): PedacoEvento[] {
  const vitima = heroiDe(c.data, d.victim) ?? "";
  const killer = quemMatou(c, d);
  if (comOuro && d.goldFed !== null) return frase(c.t, "dica.killedByGold", { gold: c.fmt.full(d.goldFed) }, { victim: vitima, killer });
  return frase(c.t, "dica.killedBy", {}, { victim: vitima, killer });
}

/** A vítima (o abate) de um herói: casa o segundo do abate com a morte que ele causou. */
export function dicaVitima(c: Contexto, jogador: number, segundo: number, titulo = "dica.kill"): DicaEvento | null {
  const matador = heroiDe(c.data, jogador);
  if (!matador) return null;
  const morte = c.data.deaths.find((d) => d.killer === jogador && d.t === segundo);
  const vitima = morte ? heroiDe(c.data, morte.victim) : null;
  const base = { titulo: c.t(titulo), tempo: clock(segundo) };
  if (!morte || !vitima) return { ...base, icone: { heroi: matador }, secoes: [[{ frase: frase(c.t, "dica.killNoVictim", {}, { killer: matador }) }]] };
  const linhas: LinhaEvento[] = [{ frase: fraseDaMorte(c, morte, true) }];
  if (morte.goldLost !== null) linhas.push({ rotulo: c.t("dica.goldLost"), valor: c.fmt.full(morte.goldLost) });
  return { ...base, icone: { heroi: vitima }, secoes: [linhas] };
}

/** A conta da parada no box, a mesma da tabela embaixo do mapa. */
function linhasDoBox(c: Contexto, d: DeathStop): LinhaEvento[] {
  const linhas: LinhaEvento[] = [];
  if (d.timeDead !== null) linhas.push({ rotulo: c.t("colTimeOut"), valor: c.t("dica.seconds", { s: d.timeDead }) });
  if (d.price === null) return linhas;
  linhas.push(
    { rotulo: c.t("boxLost"), valor: c.fmt.full(d.goldLost ?? 0) },
    { rotulo: c.t("boxFed"), valor: c.fmt.full(d.goldFed ?? 0) },
    { rotulo: c.t("boxMissed"), valor: c.fmt.full(d.missedFarm ?? 0) },
    { rotulo: c.t("colPrice"), valor: c.fmt.full(d.price), forte: true },
  );
  return linhas;
}

export function dicaMorte(c: Contexto, indice: number): DicaEvento | null {
  const d = c.data.deaths[indice];
  const vitima = d ? heroiDe(c.data, d.victim) : null;
  if (!d || !vitima) return null;
  const secoes: LinhaEvento[][] = [[{ frase: fraseDaMorte(c, d, false) }]];
  const box = linhasDoBox(c, d);
  if (box.length > 0) secoes.push(box);
  return { titulo: c.t("dica.death"), tempo: clock(d.t), icone: { heroi: vitima }, secoes };
}

// A cor de cada runa no chat do cliente do Dota (o destaque do nome dela).
const COR_RUNA: Partial<Record<RuneKind, string>> = {
  doubleDamage: "#82CAFF",
  haste: "#F62817",
  illusion: "#FFD700",
  invisibility: "#8B008B",
  regeneration: "#7FFF00",
  bounty: "#FF7800",
  arcane: "#FD3AFB",
  water: "#74A7F7",
  wisdom: "#FFC0CB",
  shield: "#555555",
};

export function dicaRuna(c: Contexto, indice: number): DicaEvento | null {
  const r = c.data.runes[indice];
  const quem = r ? heroiDe(c.data, r.player) : null;
  if (!r || !quem) return null;
  return {
    titulo: c.t(`dica.rune.${r.rune}`),
    cor: COR_RUNA[r.rune],
    tempo: clock(r.t),
    icone: { simbolo: "runa", time: null },
    secoes: [[{ frase: frase(c.t, "dica.runeBy", {}, { hero: quem }) }]],
  };
}

/** A recompra e a morte de que ela tirou o herói (o custo não vem: o OpenDota não guarda e o STRATZ manda zero). */
export function dicaRecompra(c: Contexto, indice: number): DicaEvento | null {
  const b = c.data.buybacks[indice];
  const quem = b ? heroiDe(c.data, b.player) : null;
  if (!b || !quem) return null;
  const linhas: LinhaEvento[] = [{ frase: frase(c.t, "dica.buybackBy", {}, { hero: quem }) }];
  const antes = c.data.deaths.filter((d) => d.victim === b.player && d.t <= b.t).at(-1);
  if (antes) linhas.push({ frase: frase(c.t, "dica.afterDeath", { time: clock(antes.t) }, { killer: quemMatou(c, antes) }) });
  return { titulo: c.t("dica.buyback"), tempo: clock(b.t), icone: { heroi: quem }, secoes: [linhas] };
}
