// Regras de comparação com referência de fora da partida: o tempo dos itens núcleo contra a build da faixa (/meta), os
// percentis do herói na OpenDota (com a mediana de /benchmarks para o custo do ouro por minuto) e a nota de desempenho
// do motor de MMR.

import { acerto, entre0e1, erro, isRaw, num, umaCasa } from "./base";
import type { Ficha } from "./ficha";
import { nomeDoHeroi, nomeDoItem } from "./nomes";
import { decimal, NOME_DA_ESTATISTICA, ouro, TEXTO } from "./textos";
import type { Constatacao, MetaItem, StatMediana } from "./tipos";

/** Atraso de item núcleo a partir do qual vira erro, e até onde (depois disso é outra build, não atraso). */
export const ITEM_ATRASO_MIN = 4;
export const ITEM_ATRASO_MAX = 12;
export const ITEM_ADIANTADO_MIN = 3;
export const MEDIANA_ACERTO = 0.75;
export const MEDIANA_ERRO = 0.25;
export const NOTA_ACERTO = 0.65;
export const NOTA_ERRO = 0.35;

/** O segundo da primeira compra de cada item depois da largada. */
function primeirasCompras(eu: Record<string, unknown>): Map<string, number> {
  const compras = new Map<string, number>();
  const log = Array.isArray(eu.purchase_log) ? eu.purchase_log.filter(isRaw) : [];
  for (const c of log) {
    const t = num(c.time);
    if (typeof c.key === "string" && t !== null && t > 0 && !compras.has(c.key)) compras.set(c.key, t);
  }
  return compras;
}

export function regraItens(f: Ficha, meta: MetaItem[] | null): Constatacao[] {
  if (!meta || meta.length === 0 || !f.analisada) return [];
  const compras = primeirasCompras(f.eu);
  return meta.flatMap((item): Constatacao[] => {
    const t = compras.get(item.chave);
    if (t === undefined) return [];
    const atraso = t / 60 - item.minuto;
    const nome = nomeDoItem(item.chave) ?? item.chave;
    const medida = { chave: item.chave, minuto: umaCasa(t / 60), meta: item.minuto, atraso: umaCasa(atraso) };
    const base = { id: `item:${item.chave}`, regra: "item" as const, grupo: "item" as const, segundo: t, medida };
    if (atraso >= ITEM_ATRASO_MIN && atraso <= ITEM_ATRASO_MAX) {
      return [erro({ ...base, tempo: t - item.minuto * 60, intensidade: atraso / ITEM_ATRASO_MAX, texto: TEXTO.itemErro(nome, t / 60, nomeDoHeroi(f.heroiId), f.posicao, item.minuto, atraso) })];
    }
    if (atraso <= -ITEM_ADIANTADO_MIN) {
      return [acerto({ ...base, tempo: item.minuto * 60 - t, intensidade: entre0e1(-atraso / ITEM_ATRASO_MAX), texto: TEXTO.itemAcerto(nome, t / 60, item.minuto, -atraso) })];
    }
    return [];
  });
}

export const STATS_DA_FUNCAO: Record<Ficha["funcao"], StatMediana[]> = {
  core: ["gold_per_min", "xp_per_min", "last_hits_per_min", "hero_damage_per_min", "tower_damage"],
  suporte: ["xp_per_min", "hero_damage_per_min", "hero_healing_per_min"],
};

interface Lido {
  stat: StatMediana;
  pct: number;
  raw: number;
}

function lerPercentis(f: Ficha): Lido[] {
  const bench = isRaw(f.eu.benchmarks) ? f.eu.benchmarks : null;
  if (!bench) return [];
  return STATS_DA_FUNCAO[f.funcao].flatMap((stat) => {
    const b = bench[stat];
    const pct = isRaw(b) ? num(b.pct) : null;
    const raw = isRaw(b) ? num(b.raw) : null;
    return pct === null || raw === null ? [] : [{ stat, pct, raw }];
  });
}

const valorDe = (l: Lido): string => (l.stat === "last_hits_per_min" ? decimal(l.raw) : ouro(l.raw));

export function regraMediana(f: Ficha, medianas: Partial<Record<StatMediana, number>> | null): Constatacao[] {
  const lidos = lerPercentis(f);
  if (lidos.length === 0) return [];
  const heroi = nomeDoHeroi(f.heroiId);
  const out: Constatacao[] = [];
  const pior = lidos.reduce((a, b) => (b.pct < a.pct ? b : a));
  const melhor = lidos.reduce((a, b) => (b.pct > a.pct ? b : a));
  if (pior.pct <= MEDIANA_ERRO) {
    const mediana = medianas?.[pior.stat] ?? null;
    const custo = pior.stat === "gold_per_min" && mediana !== null && mediana > pior.raw ? Math.round((mediana - pior.raw) * f.minutos) : null;
    const texto = TEXTO.medianaErro(NOME_DA_ESTATISTICA[pior.stat] ?? pior.stat, valorDe(pior), pior.pct, heroi, mediana === null ? null : ouro(mediana), custo);
    out.push(erro({ id: `mediana:${pior.stat}`, regra: "mediana", grupo: "mediana", ouro: custo, intensidade: (MEDIANA_ERRO - pior.pct) / MEDIANA_ERRO, medida: { stat: pior.stat, valor: pior.raw, percentil: Math.round(pior.pct * 100) / 100, mediana }, texto }));
  }
  if (melhor.pct >= MEDIANA_ACERTO) {
    const texto = TEXTO.medianaAcerto(NOME_DA_ESTATISTICA[melhor.stat] ?? melhor.stat, valorDe(melhor), melhor.pct, heroi);
    out.push(acerto({ id: `mediana:${melhor.stat}`, regra: "mediana", grupo: "mediana", intensidade: (melhor.pct - MEDIANA_ACERTO) / (1 - MEDIANA_ACERTO), medida: { stat: melhor.stat, valor: melhor.raw, percentil: Math.round(melhor.pct * 100) / 100 }, texto }));
  }
  return out;
}

export function regraNota(f: Ficha): Constatacao[] {
  if (f.nota === null) return [];
  const medida = { nota: Math.round(f.nota * 1000) / 1000 };
  if (f.nota >= NOTA_ACERTO) {
    return [acerto({ id: "nota", regra: "nota", grupo: "nota", intensidade: (f.nota - NOTA_ACERTO) / (1 - NOTA_ACERTO), medida, texto: TEXTO.notaAcerto(f.nota, f.funcao) })];
  }
  if (f.nota <= NOTA_ERRO) {
    return [erro({ id: "nota", regra: "nota", grupo: "nota", intensidade: (NOTA_ERRO - f.nota) / NOTA_ERRO, medida, texto: TEXTO.notaErro(f.nota, f.funcao) })];
  }
  return [];
}
