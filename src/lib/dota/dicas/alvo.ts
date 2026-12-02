// O endereço de cada dica no HTML: o ícone ganha data-dica="item:blink" (ou habilidade, heroi, talento,
// estatistica) e um ouvinte só no site (src/components/dicas/dicas-dota.tsx) abre a caixinha certa. Serve no
// servidor e no navegador: componente de servidor só acrescenta os atributos, sem virar componente de cliente.

import type { IdEstatistica } from "./estatisticas";

export type LadoDica = "top" | "bottom" | "left" | "right";

export type AlvoDica =
  | { tipo: "item"; chave: string }
  | { tipo: "habilidade"; chave: string }
  | { tipo: "heroi"; id: number }
  | { tipo: "talento"; heroi: number; chave: string }
  | { tipo: "estatistica"; id: IdEstatistica };

// Só minúscula, número e sublinhado: a chave vira caminho de arquivo em /dicas e não pode sair da pasta.
const CHAVE = /^[a-z0-9_]+$/;
const ID = /^[1-9]\d{0,4}$/;

/** Lê o valor de data-dica; null quando o endereço não é de uma dica válida. */
export function lerAlvo(valor: string | null | undefined): AlvoDica | null {
  const [tipo, a, b] = (valor ?? "").split(":");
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
