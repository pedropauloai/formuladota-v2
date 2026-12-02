// O estado da busca do site, dividido entre quem abre (o campo da barra de cima, o Ctrl+K e o nome do herói na ficha)
// e a paleta, que só carrega na primeira abertura. Store de módulo com useSyncExternalStore: nenhum provedor em volta
// do site, e quem só abre não puxa o pedaço da paleta.

import { useSyncExternalStore } from "react";
import type { TrocaDeHeroi } from "@/lib/busca/troca-heroi";

export type ModoBusca = "tudo" | "herois";

/** A ficha de herói aberta agora: escolher outro herói mantém faixa, aba e função. */
export interface FichaAberta {
  heroId: number;
  troca: TrocaDeHeroi;
}

export interface EstadoBusca {
  aberta: boolean;
  modo: ModoBusca;
  /** Conta as aberturas: a paleta nasce limpa a cada uma. */
  vez: number;
  /** A paleta já foi pedida uma vez: o pedaço dela fica montado (e a saída anima). */
  carregada: boolean;
  ficha: FichaAberta | null;
}

const INICIAL: EstadoBusca = { aberta: false, modo: "tudo", vez: 0, carregada: false, ficha: null };
let estado = INICIAL;
// Quem estava com o foco antes de abrir: ele volta para lá ao fechar.
let retorno: HTMLElement | null = null;
const ouvintes = new Set<() => void>();

function mudar(parcial: Partial<EstadoBusca>): void {
  estado = { ...estado, ...parcial };
  for (const ouvinte of ouvintes) ouvinte();
}

function assinar(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

function focoAtual(): HTMLElement | null {
  const el = document.activeElement;
  return el instanceof HTMLElement && el !== document.body ? el : null;
}

export function abrirBusca(modo: ModoBusca = "tudo", origem: HTMLElement | null = null): void {
  if (estado.aberta) {
    if (estado.modo !== modo) mudar({ modo });
    return;
  }
  retorno = origem ?? focoAtual();
  mudar({ aberta: true, modo, vez: estado.vez + 1, carregada: true });
}

export function fecharBusca(): void {
  if (estado.aberta) mudar({ aberta: false });
}

/** O atalho do teclado abre e fecha. */
export function alternarBusca(): void {
  if (estado.aberta) fecharBusca();
  else abrirBusca("tudo");
}

export function mudarModo(modo: ModoBusca): void {
  if (estado.modo !== modo) mudar({ modo });
}

export function definirFicha(ficha: FichaAberta | null): void {
  if (estado.ficha !== ficha) mudar({ ficha });
}

/** O elemento que volta a ter o foco quando a busca fecha, se ele ainda está na página. */
export function elementoDeRetorno(): HTMLElement | null {
  return retorno?.isConnected ? retorno : null;
}

export function useBusca(): EstadoBusca {
  return useSyncExternalStore(assinar, () => estado, () => INICIAL);
}
