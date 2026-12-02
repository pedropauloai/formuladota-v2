// A ilustração do balanceamento da /liga, gerada por código com semente fixa (nada desenhado à mão): dez jogadores
// de exemplo com medalhas da Valve, as 126 divisões de 10 em 5 contra 5, a escolhida (a de menor diferença com os
// dois mais fortes em times opostos, decisão do PPA de 02/12/2026) e a chance de vitória de cada time.
// É a regra explicada na página, não o matchmaking: a divisão de verdade roda no banco (frente da conduta).

import { seedMmrFromRankTier } from "@/lib/mmr";

export interface JogadorDeExemplo {
  /** Ordem de chegada na fila (0 = o primeiro). */
  id: number;
  /** Medalha da Valve no formato da OpenDota: dezena = medalha (1 a 8), unidade = estrela (Imortal sem estrela). */
  rankTier: number;
  /** Força = a medalha convertida em MMR, a mesma conversão da semente de MMR do site. */
  forca: number;
}

export interface Divisao {
  /** Ids do time da esquerda (os Iluminados); o primeiro da fila fica sempre aqui. */
  timeA: number[];
  timeB: number[];
  /** Diferença entre a força somada dos dois times. */
  diferenca: number;
  /** Os dois mais fortes caíram em times opostos. */
  separaOsDoisMaisFortes: boolean;
}

export interface Balanceamento {
  jogadores: JogadorDeExemplo[];
  /** As 126 divisões, na ordem em que a busca passa por elas. */
  divisoes: Divisao[];
  /** Posição da escolhida em divisoes. */
  escolhida: number;
  /** Ids dos dois mais fortes, o primeiro é o mais forte. */
  maisFortes: [number, number];
  /** Quantas divisões separam os dois mais fortes (as que podem ser escolhidas). */
  validas: number;
  /** Chance de vitória do time A e do time B, de 0 a 1. */
  chanceA: number;
  chanceB: number;
}

/**
 * A semente da cena que a página abre: medalhas de Guardião a Imortal, um Imortal só, e a regra dos dois mais fortes
 * muda a divisão (sem ela, o Imortal e o Divino 4 cairiam juntos). O teste prova as três coisas.
 */
export const SEMENTE_PADRAO = 52;

/** Gerador de números com semente (mulberry32): a mesma semente dá a mesma partida no servidor e no navegador. */
export function gerador(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Peso de cada medalha no sorteio (Arauto a Imortal): mais gente no meio da escada, como numa fila de verdade.
const PESOS: ReadonlyArray<readonly [medalha: number, peso: number]> = [
  [1, 4],
  [2, 8],
  [3, 14],
  [4, 18],
  [5, 20],
  [6, 16],
  [7, 12],
  [8, 8],
];
const PESO_TOTAL = PESOS.reduce((soma, [, peso]) => soma + peso, 0);

function sortearMedalha(aleatorio: () => number): number {
  let sorteio = aleatorio() * PESO_TOTAL;
  for (const [medalha, peso] of PESOS) {
    sorteio -= peso;
    if (sorteio < 0) return medalha;
  }
  return 8;
}

/** Dez jogadores de exemplo, na ordem em que entraram na fila. */
export function jogadoresDeExemplo(semente: number, quantos = 10): JogadorDeExemplo[] {
  const aleatorio = gerador(semente);
  return Array.from({ length: quantos }, (_, id) => {
    const medalha = sortearMedalha(aleatorio);
    const estrela = medalha === 8 ? 0 : 1 + Math.floor(aleatorio() * 5);
    const rankTier = medalha * 10 + estrela;
    return { id, rankTier, forca: seedMmrFromRankTier(rankTier) ?? 0 };
  });
}

/** Todas as formas de montar dois times iguais, com o primeiro jogador fixo no time A (sem contar a mesma duas vezes). */
export function todasAsDivisoes(quantos = 10): number[][] {
  const metade = quantos / 2;
  const saida: number[][] = [];
  const montar = (inicio: number, time: number[]) => {
    if (time.length === metade) {
      saida.push([...time]);
      return;
    }
    for (let i = inicio; i < quantos; i += 1) montar(i + 1, [...time, i]);
  };
  montar(1, [0]);
  return saida;
}

/** Os dois mais fortes; no empate de força, quem chegou antes na fila. */
export function doisMaisFortes(jogadores: JogadorDeExemplo[]): [number, number] {
  const ordem = [...jogadores].sort((a, b) => b.forca - a.forca || a.id - b.id);
  return [ordem[0]!.id, ordem[1]!.id];
}

/** Chance de vitória do time A pela fórmula do Elo sobre a média de força de cada time (a do MMR do site). */
export function chanceDeVitoria(mediaA: number, mediaB: number): number {
  return 1 / (1 + Math.pow(10, (mediaB - mediaA) / 400));
}

export function balancear(jogadores: JogadorDeExemplo[]): Balanceamento {
  const forca = new Map(jogadores.map((j) => [j.id, j.forca]));
  const soma = (ids: number[]) => ids.reduce((total, id) => total + (forca.get(id) ?? 0), 0);
  const maisFortes = doisMaisFortes(jogadores);
  const divisoes: Divisao[] = todasAsDivisoes(jogadores.length).map((timeA) => {
    const timeB = jogadores.map((j) => j.id).filter((id) => !timeA.includes(id));
    return {
      timeA,
      timeB,
      diferenca: Math.abs(soma(timeA) - soma(timeB)),
      separaOsDoisMaisFortes: timeA.includes(maisFortes[0]) !== timeA.includes(maisFortes[1]),
    };
  });
  const validas = divisoes.filter((d) => d.separaOsDoisMaisFortes).length;
  // Menor diferença entre as que separam os dois mais fortes; empate fica com a primeira na ordem.
  let escolhida = -1;
  divisoes.forEach((d, i) => {
    if (validas > 0 && !d.separaOsDoisMaisFortes) return;
    if (escolhida < 0 || d.diferenca < divisoes[escolhida]!.diferenca) escolhida = i;
  });
  const melhor = divisoes[escolhida]!;
  const chanceA = chanceDeVitoria(soma(melhor.timeA) / melhor.timeA.length, soma(melhor.timeB) / melhor.timeB.length);
  return { jogadores, divisoes, escolhida, maisFortes, validas, chanceA, chanceB: 1 - chanceA };
}

/** A divisão de menor diferença sem a regra dos dois mais fortes: serve para mostrar quando a regra muda o resultado. */
export function melhorSemARegra(b: Balanceamento): number {
  let melhor = 0;
  b.divisoes.forEach((d, i) => {
    if (d.diferenca < b.divisoes[melhor]!.diferenca) melhor = i;
  });
  return melhor;
}

/**
 * A melhor divisão válida que a busca já tinha achado depois de olhar as k primeiras (k de 0 a 126): é o que a
 * ilustração mostra nos times enquanto a busca anda. Antes da primeira válida, vale a primeira válida da lista.
 */
export function melhorAteCada(b: Balanceamento): number[] {
  const primeiraValida = b.divisoes.findIndex((d) => d.separaOsDoisMaisFortes);
  const saida: number[] = [primeiraValida];
  let melhor = -1;
  b.divisoes.forEach((d, i) => {
    if (d.separaOsDoisMaisFortes && (melhor < 0 || d.diferenca < b.divisoes[melhor]!.diferenca)) melhor = i;
    saida.push(melhor < 0 ? primeiraValida : melhor);
  });
  return saida;
}
