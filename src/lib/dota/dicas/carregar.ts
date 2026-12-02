// Busca a dica no primeiro mouse em cima do ícone e guarda em memória. Cada dica é um arquivo pequeno em
// public/dicas, servido direto pela Cloudflare sem acordar o Worker; o ?v= é o hash do conteúdo, então o navegador
// guarda por um ano e o patch novo chega com endereço novo.

import { VERSAO_DICAS } from "./versao";

export type Idioma = "pt" | "en" | "es";
export type PastaDica = "item" | "habilidade" | "heroi";

export function enderecoDica(idioma: Idioma, pasta: PastaDica, chave: string): string {
  return `/dicas/${idioma}/${pasta}/${chave}.json?v=${VERSAO_DICAS}`;
}

type Buscar = (url: string) => Promise<Response>;

export interface Carregador {
  /** A dica (null quando não existe), buscando só na primeira vez. */
  carregar<T>(idioma: Idioma, pasta: PastaDica, chave: string): Promise<T | null>;
  /** Já em memória: a dica, null (não existe) ou undefined (ainda não chegou). */
  pronta<T>(idioma: Idioma, pasta: PastaDica, chave: string): T | null | undefined;
}

export function criarCarregador(buscar: Buscar): Carregador {
  const pedidos = new Map<string, Promise<unknown>>();
  const prontas = new Map<string, unknown>();
  return {
    carregar<T>(idioma: Idioma, pasta: PastaDica, chave: string): Promise<T | null> {
      const url = enderecoDica(idioma, pasta, chave);
      const pedido = pedidos.get(url);
      if (pedido) return pedido as Promise<T | null>;
      const novo = buscar(url)
        .then(async (resposta) => {
          // 404 é dica que não existe (item de patch antigo): guarda o "não tem" e não pergunta de novo.
          if (resposta.status === 404) {
            prontas.set(url, null);
            return null;
          }
          if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
          const dados = (await resposta.json()) as T;
          prontas.set(url, dados);
          return dados;
        })
        .catch(() => {
          // Falha de rede: o próximo mouse tenta de novo.
          pedidos.delete(url);
          return null;
        });
      pedidos.set(url, novo);
      return novo;
    },
    pronta<T>(idioma: Idioma, pasta: PastaDica, chave: string): T | null | undefined {
      const url = enderecoDica(idioma, pasta, chave);
      return prontas.has(url) ? (prontas.get(url) as T | null) : undefined;
    },
  };
}

/** O carregador do site: um só, compartilhado por todas as dicas da página. */
export const dicas: Carregador = criarCarregador((url) => fetch(url));
