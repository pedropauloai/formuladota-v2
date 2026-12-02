// Busca no datafeed oficial do dota2.com (o mesmo que alimenta as páginas de herói da Valve), com novas
// tentativas, poucas conexões ao mesmo tempo e uma pasta opcional que guarda as respostas para refazer o
// trabalho sem baixar tudo de novo.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = "https://www.dota2.com/datafeed";
const TENTATIVAS = 4;
const SIMULTANEAS = 6;

export type IdiomaValve = "brazilian" | "english" | "latam";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function buscarUma(url: string): Promise<unknown> {
  let erro: unknown;
  for (let tentativa = 0; tentativa < TENTATIVAS; tentativa++) {
    try {
      const resposta = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20_000) });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const corpo = (await resposta.json()) as { result?: { data?: unknown; status?: number } };
      // As listas não trazem "status"; os detalhes trazem status 1 quando deu certo.
      if (!corpo.result?.data || (corpo.result.status !== undefined && corpo.result.status !== 1)) throw new Error("resposta sem dados");
      return corpo.result.data;
    } catch (e) {
      erro = e;
      await esperar(500 * 2 ** tentativa);
    }
  }
  throw new Error(`${url}: ${erro instanceof Error ? erro.message : String(erro)}`);
}

export class Datafeed {
  constructor(private readonly cache?: string) {
    if (cache) mkdirSync(cache, { recursive: true });
  }

  async buscar<T>(rota: string, idioma: IdiomaValve, extra = ""): Promise<T> {
    const arquivo = this.cache ? join(this.cache, `${idioma}-${rota}${extra.replace(/[^a-z0-9]+/gi, "-")}.json`) : null;
    if (arquivo && existsSync(arquivo)) return JSON.parse(readFileSync(arquivo, "utf8")) as T;
    const dados = await buscarUma(`${BASE}/${rota}?language=${idioma}${extra}`);
    if (arquivo) writeFileSync(arquivo, JSON.stringify(dados));
    return dados as T;
  }
}

/** Roda as tarefas com poucas ao mesmo tempo, na ordem da lista. */
export async function emLotes<E, R>(itens: E[], tarefa: (item: E) => Promise<R>): Promise<R[]> {
  const saida: R[] = new Array(itens.length);
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length) {
      const i = proximo++;
      saida[i] = await tarefa(itens[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(SIMULTANEAS, itens.length) }, trabalhador));
  return saida;
}
