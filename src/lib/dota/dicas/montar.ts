// Monta as dicas de item, habilidade e herói a partir do datafeed oficial (www.dota2.com/datafeed) e dos rótulos
// dos arquivos de idioma do jogo. Puro: o gerador (scripts/dota/gerar-dicas.ts) busca e grava. Os números saem de
// resolver.ts; o alto da dica de habilidade, de cabecalho.ts.

import type { HabilidadeBruta, HeroiBruto, ItemListaBruto } from "./bruto";
import { cabecalho } from "./cabecalho";
import type { ValoresJogo } from "./kv";
import type { RotulosValve } from "./localizacao";
import { algum, juntar, resolvedor, resolvedorTalento, resolverTexto, textoPuro, type ContextoJogo, type Variante } from "./resolver";
import type { BlocoItem, ComponenteItem, DicaHabilidade, DicaHeroi, DicaItem, LinhaValve, TextoValve } from "./tipos";
import { blocosHtml, formatarValores, separarIngles, textoValve } from "./valve-texto";

export type { HabilidadeBruta, HeroiBruto, ItemListaBruto, ValorEspecialBruto } from "./bruto";
export type { ContextoJogo } from "./resolver";

/** "+$str" com 10 vira "+10 de Força": o número em destaque, como no jogo. */
function linhaBonus(rotulo: string, valores: number[], porcentagem: boolean, variaveis: Map<string, string>, removidos: string[]): TextoValve {
  const sinalTexto = rotulo[0]!;
  const resto = rotulo.slice(1).trim().replace(/\$([a-z_]+)/gi, (inteiro, nome: string) => {
    const valor = variaveis.get(nome.toLowerCase());
    if (valor === undefined) removidos.push(inteiro);
    return valor ?? "";
  });
  const negativos = valores.every((v) => v < 0);
  const sinal = negativos ? "-" : sinalTexto;
  const numeros = negativos || sinalTexto === "-" ? valores.map(Math.abs) : valores;
  const texto = textoValve(resto, () => null).trechos;
  return juntar([`${sinal}${formatarValores(numeros, porcentagem)}`, "v"], ...(texto.length ? [" ", ...texto] : []));
}

function linhasDe(raw: HabilidadeBruta, variaveis: Map<string, string>, removidos: string[]): LinhaValve[] {
  return raw.special_values.flatMap((s): LinhaValve[] => {
    const rotulo = textoPuro(s.heading_loc);
    if (!rotulo || s.required_facet || !s.values_float.some((v) => v !== 0)) return [];
    if (/^[+-]/.test(rotulo)) return [{ bonus: linhaBonus(rotulo, s.values_float, s.is_percentage, variaveis, removidos) }];
    return [{ rotulo, valor: formatarValores(s.values_float, s.is_percentage) }];
  });
}

/** As peças da receita (a primeira, quando há mais de uma) e o pergaminho, se ele custa ouro. */
export function componentesDe(nome: string, lista: ItemListaBruto[], custoPorId: Map<number, number>): ComponenteItem[] | undefined {
  const receita = lista.find((i) => i.name === nome.replace(/^item_/, "item_recipe_"));
  const pecas = receita?.recipes[0]?.items;
  if (!receita || !pecas?.length) return undefined;
  const porId = new Map(lista.map((i) => [i.id, i]));
  const componentes = pecas.flatMap((id): ComponenteItem[] => {
    const peca = porId.get(id);
    return peca ? [{ chave: peca.name.replace(/^item_/, ""), nome: peca.name_loc, custo: custoPorId.get(id) ?? 0 }] : [];
  });
  const custoReceita = custoPorId.get(receita.id) ?? 0;
  if (custoReceita > 0 && receita.name_loc) componentes.push({ chave: "recipe", nome: receita.name_loc, custo: custoReceita });
  return componentes;
}

/** Os blocos com uso ativo, achados pelo título em inglês ("Active:", "Use:", "Toggle:"). */
export function blocosAtivosEmIngles(descIngles: string): number[] {
  return blocosHtml(separarIngles(descIngles).texto).flatMap((b, i) => (b.titulo && /^(active|use|toggle)\b/i.test(b.titulo) ? [i] : []));
}

/** "Item neutro — Classe {d:neutral_item_tier_number}" com a classe do item no lugar. */
export function rotuloNeutro(modelo: string, classe: number): TextoValve {
  return textoValve(modelo, (nome) => (nome === "neutral_item_tier_number" ? [classe] : null)).trechos;
}

export interface OpcoesItem extends ContextoJogo {
  variaveis: Map<string, string>;
  /** Índices dos blocos ativos, vindos do texto em inglês; sem isso, lê do próprio texto. */
  ativos?: number[];
  componentes?: ComponenteItem[];
  neutro?: TextoValve;
}

function blocosDoItem(raw: HabilidadeBruta, texto: string, opcoes: OpcoesItem, removidos: string[]): BlocoItem[] {
  const ativos = opcoes.ativos ?? blocosAtivosEmIngles(raw.desc_loc ?? "");
  const resolver = resolvedor(raw, opcoes);
  const blocos = blocosHtml(texto).map(
    (b, i): BlocoItem => ({
      ...(b.titulo ? { titulo: b.titulo } : {}),
      ...(ativos.includes(i) ? { ativo: true as const } : {}),
      texto: resolverTexto(b.html, resolver, removidos),
    }),
  );
  const recarga = algum(raw.cooldowns);
  const mana = algum(raw.mana_costs);
  // A recarga e a mana ficam no primeiro bloco ativo; passiva com recarga leva no primeiro bloco com título.
  const alvo = blocos.find((b) => b.ativo) ?? blocos.find((b) => b.titulo);
  if (alvo && recarga) alvo.recarga = recarga;
  if (alvo && mana) alvo.mana = mana;
  return blocos.filter((b) => b.texto.length);
}

export function montarItem(raw: HabilidadeBruta, opcoes: OpcoesItem): { dica: DicaItem; removidos: string[] } {
  const removidos: string[] = [];
  const desc = separarIngles(raw.desc_loc ?? "");
  const lore = separarIngles(raw.lore_loc ?? "");
  const bonus = linhasDe(raw, opcoes.variaveis, removidos).flatMap((l) => ("bonus" in l ? [l.bonus] : [juntar([l.valor, "v"], " ", l.rotulo)]));
  const dica: DicaItem = { nome: raw.name_loc, custo: raw.item_cost ?? 0, bonus, blocos: blocosDoItem(raw, desc.texto, opcoes, removidos) };
  const ingles = desc.ingles ?? lore.ingles;
  // O nome que não muda entre os idiomas (Maelstrom) não se repete embaixo.
  if (ingles && ingles !== raw.name_loc) dica.ingles = ingles;
  if (opcoes.neutro?.length) dica.neutro = opcoes.neutro;
  if (opcoes.componentes?.length) dica.componentes = opcoes.componentes;
  const textoLore = textoPuro(lore.texto);
  if (textoLore) dica.lore = textoLore;
  return { dica, removidos };
}

function textoExtra(html: string | undefined, raw: HabilidadeBruta, ctx: ContextoJogo, variante: Variante, removidos: string[]): TextoValve | undefined {
  if (!html?.trim()) return undefined;
  const trechos = resolverTexto(html, resolvedor(raw, ctx, variante), removidos);
  return trechos.length ? trechos : undefined;
}

export function montarHabilidade(raw: HabilidadeBruta, rotulos: RotulosValve, ctx: ContextoJogo = {}): { dica: DicaHabilidade; removidos: string[] } {
  const removidos: string[] = [];
  const desc = separarIngles(raw.desc_loc ?? "");
  const texto = resolverTexto(desc.texto, resolvedor(raw, ctx), removidos);
  const dica: DicaHabilidade = { nome: raw.name_loc, cabecalho: cabecalho(raw, rotulos), texto, linhas: linhasDe(raw, rotulos.variaveis, removidos) };
  if (desc.ingles && desc.ingles !== raw.name_loc) dica.ingles = desc.ingles;
  if (raw.ability_is_innate) dica.inata = true;
  const recarga = algum(raw.cooldowns);
  const mana = algum(raw.mana_costs);
  if (recarga) dica.recarga = recarga;
  if (mana) dica.mana = mana;
  const cetro = textoExtra(raw.scepter_loc, raw, ctx, "cetro", removidos);
  const fragmento = textoExtra(raw.shard_loc, raw, ctx, "fragmento", removidos);
  if (cetro) dica.cetro = cetro;
  if (fragmento) dica.fragmento = fragmento;
  const lore = textoPuro(separarIngles(raw.lore_loc ?? "").texto);
  if (lore) dica.lore = lore;
  return { dica, removidos };
}

const ATRIBUTOS = ["str", "agi", "int", "uni"] as const;

export function montarHeroi(raw: HeroiBruto, rotulos: RotulosValve, jogo?: ValoresJogo, ingles?: string): { dica: DicaHeroi; removidos: string[] } {
  const removidos: string[] = [];
  const atributo = ATRIBUTOS[raw.primary_attr] ?? "uni";
  const funcoes = raw.role_levels
    .map((nivel, i) => ({ nivel, i }))
    .filter((f) => f.nivel > 0)
    .sort((a, b) => b.nivel - a.nivel || a.i - b.i)
    .flatMap((f) => (rotulos.funcoes[f.i] ? [rotulos.funcoes[f.i]!] : []));
  const talentos: Record<string, TextoValve> = {};
  for (const talento of raw.talents) {
    const faltando: string[] = [];
    const texto = resolverTexto(talento.name_loc, resolvedorTalento(talento, raw, jogo), faltando);
    removidos.push(...faltando.map((n) => `${talento.name}:${n}`));
    if (texto.length) talentos[talento.name] = texto;
  }
  const dica: DicaHeroi = {
    nome: raw.name_loc,
    slug: raw.name.replace(/^npc_dota_hero_/, ""),
    atributo,
    atributoNome: rotulos.atributos[atributo],
    ataque: raw.attack_capability === 2 ? rotulos.ataque.distancia : rotulos.ataque.corpo,
    funcoes,
    complexidade: raw.complexity,
    talentos,
  };
  if (ingles && ingles !== raw.name_loc) dica.ingles = ingles;
  const resumo = textoPuro(raw.npe_desc_loc);
  if (resumo) dica.resumo = resumo;
  return { dica, removidos };
}
