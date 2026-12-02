// Formato das dicas de mouse que o `pnpm gen:dicas` grava em public/dicas/<idioma>/ e o navegador lê no primeiro
// mouse em cima do ícone. Os textos são os da Valve (datafeed oficial do dota2.com), já com os números no lugar
// dos marcadores, em trechos simples: o navegador desenha sem HTML cru.

/** v: número que veio de um marcador; b: negrito; i: itálico; s: destaque da Valve; m: apagado. */
export type Estilo = "v" | "b" | "i" | "s" | "m";

/** Um pedaço do texto: corrido ou com estilo (o destaque pode trazer a cor da Valve). "\n" quebra a linha. */
export type Trecho = string | [texto: string, estilo: Estilo] | [texto: string, estilo: "s", cor: string];

export type TextoValve = Trecho[];

/** Linha "RÓTULO: valor" (habilidade) ou linha de bônus "+10 de Força" (item e algumas habilidades). */
export type LinhaValve = { rotulo: string; valor: string } | { bonus: TextoValve };

/** Um bloco do item: "Ativa: Avatar" com a recarga e a mana dele, "Passiva: Supressão" ou o texto solto. */
export interface BlocoItem {
  titulo?: string;
  ativo?: true;
  texto: TextoValve;
  recarga?: string;
  mana?: string;
}

export interface ComponenteItem {
  /** Nome interno sem "item_" (ex.: "ogre_axe"); "recipe" para o pergaminho da receita. */
  chave: string;
  nome: string;
  custo: number;
}

export interface DicaItem {
  nome: string;
  /** O nome em inglês que a Valve põe no texto dos outros idiomas ("Em inglês: Blink Dagger"). */
  ingles?: string;
  custo: number;
  /** Nível do item neutro, de 1 em diante. */
  neutro?: number;
  bonus: TextoValve[];
  blocos: BlocoItem[];
  componentes?: ComponenteItem[];
  lore?: string;
}

/** Linha do alto da dica de habilidade, como no jogo: "HABILIDADE: Unidade-alvo", "TIPO DE DANO: Mágico". */
export interface CabecalhoHabilidade {
  rotulo: string;
  valor: TextoValve;
}

export interface DicaHabilidade {
  nome: string;
  ingles?: string;
  inata?: true;
  cabecalho: CabecalhoHabilidade[];
  texto: TextoValve;
  linhas: LinhaValve[];
  recarga?: string;
  mana?: string;
  cetro?: TextoValve;
  fragmento?: TextoValve;
  lore?: string;
}

export type AtributoHeroi = "str" | "agi" | "int" | "uni";

export interface DicaHeroi {
  nome: string;
  atributo: AtributoHeroi;
  atributoNome: string;
  ataque: string;
  funcoes: string[];
  complexidade: number;
  complexidadeRotulo: string;
  resumo?: string;
  /** Os talentos do herói pelo nome interno: a dica do talento lê daqui. */
  talentos: Record<string, TextoValve>;
}

export type TipoDica = "item" | "habilidade" | "heroi" | "talento" | "estatistica";
