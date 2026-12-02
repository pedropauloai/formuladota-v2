// De onde sai o número de cada marcador da Valve: o datafeed primeiro, depois o arquivo de dados do jogo, depois
// as outras habilidades do mesmo herói (o texto do Cetro às vezes usa um valor de outra). A frase com marcador sem
// número em lugar nenhum sai da dica e volta em `removidos`: a dica nunca mostra %marcador% cru.

import type { HabilidadeBruta, HeroiBruto } from "./bruto";
import type { BonusJogo, ValorJogo, ValoresJogo } from "./kv";
import type { TextoValve, Trecho } from "./tipos";
import { formatarValores, semFrasesCom, textoValve, type Resolvedor } from "./valve-texto";

/** O que mais o gerador sabe do jogo para achar um número: os valores dos arquivos de dados e as vizinhas. */
export interface ContextoJogo {
  /** Valores dos arquivos de dados do jogo (do herói ou de items.txt), por habilidade. */
  jogo?: ValoresJogo;
  /** As outras habilidades do mesmo herói no datafeed. */
  vizinhas?: HabilidadeBruta[];
}

export type Variante = "cetro" | "fragmento";
const CHAVE_BONUS: Record<Variante, string> = { cetro: "special_bonus_scepter", fragmento: "special_bonus_shard" };

// Os campos do topo que a Valve também deixa usar como marcador (%AbilityCooldown%).
function campoDoTopo(raw: HabilidadeBruta, nome: string): number[] | undefined {
  const campos: Record<string, number[] | undefined> = {
    abilitycooldown: raw.cooldowns,
    abilitymanacost: raw.mana_costs,
    abilitycastrange: raw.cast_ranges,
    abilitycastpoint: raw.cast_points,
    abilitychanneltime: raw.channel_times,
    abilityduration: raw.durations,
    abilitydamage: raw.damages,
  };
  return campos[nome];
}

const somar = (base: number[], extra: number[]) => (extra.length === 1 ? base.map((v) => v + extra[0]!) : extra.map((v, i) => v + (base[i] ?? base[0]!)));

function aplicarBonus(base: number[], bonus: BonusJogo): number[] {
  if (bonus.operacao === "=") return [bonus.valor];
  if (bonus.operacao === "x") return base.map((v) => v * bonus.valor);
  return base.map((v) => v + (bonus.operacao === "-" ? -bonus.valor : bonus.valor));
}

/** O valor no datafeed: o próprio valor especial (com o bônus do Cetro ou do Fragmento) ou um campo do topo. */
function doDatafeed(raw: HabilidadeBruta, nome: string, variante: Variante | undefined, comTopo: boolean): number[] | null {
  const especial = raw.special_values.find((s) => s.name.toLowerCase() === nome);
  if (especial) {
    const base = especial.values_float.length ? especial.values_float : [0];
    const extra = variante === "cetro" ? especial.values_scepter : variante === "fragmento" ? especial.values_shard : undefined;
    return extra?.length ? somar(base, extra) : base;
  }
  const topo = comTopo ? campoDoTopo(raw, nome) : undefined;
  return topo?.length ? topo : null;
}

function doJogo(valores: Map<string, ValorJogo> | undefined, nome: string, variante: Variante | undefined): number[] | null {
  const valor = valores?.get(nome);
  if (!valor) return null;
  const base = valor.valores.length ? valor.valores : [0];
  const bonus = variante ? valor.bonus[CHAVE_BONUS[variante]] : undefined;
  return bonus ? aplicarBonus(base, bonus) : base;
}

/** "%bonus_X%" no texto do Cetro ou do Fragmento: só o que ele acrescenta ao valor X. */
function soOBonus(raw: HabilidadeBruta, jogo: Map<string, ValorJogo> | undefined, alvo: string, variante: Variante): number[] | null {
  const especial = raw.special_values.find((s) => s.name.toLowerCase() === alvo);
  const extra = variante === "cetro" ? especial?.values_scepter : especial?.values_shard;
  if (extra?.length) return extra.map(Math.abs);
  const bonus = jogo?.get(alvo)?.bonus[CHAVE_BONUS[variante]];
  return bonus ? [bonus.valor] : null;
}

/** Datafeed, depois o arquivo de dados do jogo, depois as outras habilidades do herói. */
export function resolvedor(raw: HabilidadeBruta, ctx: ContextoJogo, variante?: Variante): Resolvedor {
  const proprio = ctx.jogo?.get(raw.name);
  return (marcador) => {
    const nome = marcador.toLowerCase();
    const direto = doDatafeed(raw, nome, variante, true) ?? doJogo(proprio, nome, variante);
    if (direto) return direto;
    if (variante && nome.startsWith("bonus_")) {
      const bonus = soOBonus(raw, proprio, nome.slice("bonus_".length), variante);
      if (bonus) return bonus;
    }
    for (const vizinha of ctx.vizinhas ?? []) {
      const valor = vizinha.name === raw.name ? null : doDatafeed(vizinha, nome, variante, false);
      if (valor) return valor;
    }
    for (const [habilidade, valores] of ctx.jogo ?? []) {
      const outra = habilidade !== raw.name && !habilidade.startsWith("item_") && !habilidade.startsWith("special_bonus");
      const valor = outra ? doJogo(valores, nome, variante) : null;
      if (valor) return valor;
    }
    return null;
  };
}

/** O número do talento: valor do próprio talento ou o bônus que ele dá num valor de habilidade ({s:bonus_X}). */
export function resolvedorTalento(talento: HabilidadeBruta, heroi: HeroiBruto, jogo: ValoresJogo | undefined): Resolvedor {
  const nomeTalento = talento.name.toLowerCase();
  return (marcador) => {
    const nome = marcador.toLowerCase();
    const proprio = talento.special_values.find((s) => s.name.toLowerCase() === nome);
    if (proprio?.values_float.length) return proprio.values_float;
    const doTalento = jogo?.get(talento.name)?.get(nome);
    if (doTalento?.valores.length) return doTalento.valores;
    const alvo = nome.replace(/^bonus_/, "");
    for (const habilidade of heroi.abilities) {
      for (const especial of habilidade.special_values) {
        const bonus = especial.name.toLowerCase() === alvo ? especial.bonuses?.find((b) => b.name === talento.name) : undefined;
        if (bonus) return [bonus.value];
      }
    }
    for (const valores of jogo?.values() ?? []) {
      const bonus = valores.get(alvo)?.bonus[nomeTalento];
      if (bonus) return [bonus.valor];
    }
    return null;
  };
}

/** O texto com os números; a frase com valor que só existe na partida ou em lugar nenhum sai. */
export function resolverTexto(html: string, resolver: Resolvedor, removidos: string[]): TextoValve {
  const semPartida = semFrasesCom(html, (m) => m.toLowerCase().startsWith("customval_"));
  const primeira = textoValve(semPartida, resolver);
  if (!primeira.faltando.length) return primeira.trechos;
  removidos.push(...primeira.faltando);
  const faltam = new Set(primeira.faltando.map((m) => m.toLowerCase()));
  const segunda = textoValve(semFrasesCom(semPartida, (m) => faltam.has(m.toLowerCase())), resolver);
  return segunda.faltando.length ? [] : segunda.trechos;
}

/** "95" ou "10.5 / 9 / 7.5 / 6"; nada quando todos os níveis são zero. */
export const algum = (valores: readonly number[] | undefined) => (valores?.some((v) => v !== 0) ? formatarValores(valores) : undefined);

/** Junta trechos e cola texto corrido vizinho. */
export function juntar(...partes: Trecho[]): TextoValve {
  const saida: TextoValve = [];
  for (const parte of partes) {
    const ultimo = saida.at(-1);
    if (typeof parte === "string" && typeof ultimo === "string") saida[saida.length - 1] = ultimo + parte;
    else if (parte !== "") saida.push(parte);
  }
  return saida;
}

export function textoPuro(html: string | undefined): string {
  return textoValve(html ?? "", () => null).trechos.map((t) => (typeof t === "string" ? t : t[0])).join("").trim();
}
