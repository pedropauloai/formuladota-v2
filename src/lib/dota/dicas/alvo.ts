// O endereço de cada dica no HTML: o ícone ganha data-dica="item:blink" (ou habilidade, heroi, talento,
// estatistica, evento) e um ouvinte só no site (src/components/dicas/dicas-dota.tsx) abre a caixinha certa. Serve no
// servidor e no navegador: componente de servidor só acrescenta os atributos, sem virar componente de cliente.

import type { IdEstatistica } from "./estatisticas";

export type LadoDica = "top" | "bottom" | "left" | "right";

type PorIndice = "morte" | "runa" | "recompra" | "sentinela" | "objetivo" | "batalha";

/**
 * Um acontecimento da aba Gráficos do placar. O índice é a posição na lista da linha do tempo (TimelineData): a
 * caixinha monta o texto com a linha do tempo que a aba registrou (src/lib/dota/timeline/tip-source.ts).
 */
export type EventoRef =
  | { tipo: "vitima"; jogador: number; t: number }
  | { tipo: PorIndice; indice: number }
  | { tipo: "predio"; id: string }
  | { tipo: "roshan"; t: number }
  | { tipo: "portal" };

export type AlvoDica =
  | { tipo: "item"; chave: string }
  | { tipo: "habilidade"; chave: string }
  | { tipo: "heroi"; id: number }
  | { tipo: "talento"; heroi: number; chave: string }
  | { tipo: "estatistica"; id: IdEstatistica }
  | { tipo: "evento"; ref: EventoRef };

// Só minúscula, número e sublinhado: a chave vira caminho de arquivo em /dicas e não pode sair da pasta.
const CHAVE = /^[a-z0-9_]+$/;
const ID = /^[1-9]\d{0,4}$/;
const INDICE = /^\d{1,5}$/;
const SEGUNDO = /^-?\d{1,5}$/;
const POR_INDICE: ReadonlySet<string> = new Set<PorIndice>(["morte", "runa", "recompra", "sentinela", "objetivo", "batalha"]);

function lerEvento(partes: string[]): EventoRef | null {
  const [tipo, a, b] = partes;
  if (tipo === "vitima" && partes.length === 3 && INDICE.test(a ?? "") && SEGUNDO.test(b ?? "")) return { tipo, jogador: Number(a), t: Number(b) };
  if (tipo === "portal" && partes.length === 1) return { tipo };
  if (partes.length !== 2 || tipo === undefined || a === undefined) return null;
  if (tipo === "predio" && CHAVE.test(a)) return { tipo, id: a };
  if (tipo === "roshan" && SEGUNDO.test(a)) return { tipo, t: Number(a) };
  if (POR_INDICE.has(tipo) && INDICE.test(a)) return { tipo: tipo as PorIndice, indice: Number(a) };
  return null;
}

function escreverEvento(ref: EventoRef): string {
  if (ref.tipo === "vitima") return `evento:vitima:${ref.jogador}:${Math.round(ref.t)}`;
  if (ref.tipo === "predio") return `evento:predio:${ref.id}`;
  if (ref.tipo === "roshan") return `evento:roshan:${Math.round(ref.t)}`;
  if (ref.tipo === "portal") return "evento:portal";
  return `evento:${ref.tipo}:${ref.indice}`;
}

/** Lê o valor de data-dica; null quando o endereço não é de uma dica válida. */
export function lerAlvo(valor: string | null | undefined): AlvoDica | null {
  const partes = (valor ?? "").split(":");
  const [tipo, a, b] = partes;
  if (tipo === "evento") {
    const ref = lerEvento(partes.slice(1));
    return ref ? { tipo, ref } : null;
  }
  if ((tipo === "item" || tipo === "habilidade") && a && CHAVE.test(a)) return { tipo, chave: a };
  if (tipo === "heroi" && a && ID.test(a)) return { tipo, id: Number(a) };
  if (tipo === "talento" && a && ID.test(a) && b && CHAVE.test(b)) return { tipo, heroi: Number(a), chave: b };
  if (tipo === "estatistica" && a && /^[A-Za-z]+$/.test(a)) return { tipo, id: a as IdEstatistica };
  return null;
}

export interface OpcoesDica {
  /** Leva foco do teclado (tabIndex 0). Desligue quando o ícone já está dentro de link ou botão. @default true */
  focavel?: boolean;
  /** Lado preferido da caixinha. @default "top" */
  lado?: LadoDica;
}

export interface AtributosDica {
  "data-dica": string;
  "data-dica-lado"?: LadoDica;
  tabIndex?: number;
}

/** Sem dica: nenhum atributo, para espalhar no elemento sem condição. */
export type SemDica = { [K in keyof AtributosDica]?: never };

function atributos(valor: string, opcoes: OpcoesDica = {}): AtributosDica {
  return {
    "data-dica": valor,
    ...(opcoes.lado && opcoes.lado !== "top" ? { "data-dica-lado": opcoes.lado } : {}),
    ...(opcoes.focavel === false ? {} : { tabIndex: 0 }),
  };
}

/** Item pelo nome interno sem "item_" (ex.: "blink", o `name` do catálogo de itens). */
export function dicaItem(chave: string | null | undefined, opcoes?: OpcoesDica): AtributosDica | SemDica {
  return chave && CHAVE.test(chave) ? atributos(`item:${chave}`, opcoes) : {};
}

/** Herói pelo id da Valve. */
export function dicaHeroi(id: number | null | undefined, opcoes?: OpcoesDica): AtributosDica | SemDica {
  return id && id > 0 ? atributos(`heroi:${id}`, opcoes) : {};
}

/** Habilidade pelo nome interno (ex.: "antimage_mana_break"). */
export function dicaHabilidade(chave: string | null | undefined, opcoes?: OpcoesDica): AtributosDica | SemDica {
  return chave && CHAVE.test(chave) ? atributos(`habilidade:${chave}`, opcoes) : {};
}

/** Talento: o texto mora na dica do herói, então vai o herói junto. */
export function dicaTalento(heroi: number | null | undefined, chave: string | null | undefined, opcoes?: OpcoesDica): AtributosDica | SemDica {
  return heroi && heroi > 0 && chave && CHAVE.test(chave) ? atributos(`talento:${heroi}:${chave}`, opcoes) : {};
}

/** Estatística de partida pelo id do catálogo (src/lib/dota/dicas/estatisticas.ts). */
export function dicaEstatistica(id: IdEstatistica, opcoes?: OpcoesDica): AtributosDica {
  return atributos(`estatistica:${id}`, opcoes);
}

/** Acontecimento da linha do tempo (vítima, morte, runa, recompra, sentinela, prédio, Roshan, batalha, portal). */
export function dicaEvento(ref: EventoRef, opcoes?: OpcoesDica): AtributosDica {
  return atributos(escreverEvento(ref), opcoes);
}
