// Monta o Relatório FORMULADOTA de uma partida: roda as regras na ficha da pessoa e escolhe o resumo (até 3 acertos, os 3
// erros que mais custaram, no máximo um de cada grupo, e a tarefa da regra que mais pesou). Determinístico: a mesma
// partida dá o mesmo relatório. Regra pura.

import { montarFicha, type Ficha } from "./ficha";
import { nomeDoItem } from "./nomes";
import { METAS, regraFarm, regraGpm, regraRota } from "./regras-ouro";
import { regraMortes, regraRecompra } from "./regras-mortes";
import { regraItens, regraMediana, regraNota, STATS_DA_FUNCAO } from "./regras-referencia";
import { regraLutas, regraVisao } from "./regras-time";
import { isRaw, num } from "./base";
import { NOME_DA_ESTATISTICA, TAREFA } from "./textos";
import { RELATORIO_VERSAO, type ComparativoBenchmark, type Constatacao, type ContextoRelatorio, type RegraId, type RelatorioPartida, type StatMediana, type Tarefa } from "./tipos";

type Raw = Record<string, unknown>;
const NO_RESUMO = 3;

/** O que tem ouro primeiro (do maior para o menor); depois o mais forte; empate pelo id, para sair sempre igual. */
function ordem(a: Constatacao, b: Constatacao): number {
  return (b.ouro ?? -1) - (a.ouro ?? -1) || b.intensidade - a.intensidade || a.id.localeCompare(b.id);
}

function melhoresPorGrupo(lista: Constatacao[]): Constatacao[] {
  const vistos = new Set<string>();
  const out: Constatacao[] = [];
  for (const c of [...lista].sort(ordem)) {
    if (vistos.has(c.grupo)) continue;
    vistos.add(c.grupo);
    out.push(c);
    if (out.length === NO_RESUMO) break;
  }
  return out;
}

function textoDaTarefa(regra: RegraId, total: number, erros: Constatacao[], ficha: Ficha | null): string {
  const primeiro = erros.find((c) => c.regra === regra);
  if (regra === "farm_10" || regra === "farm_ritmo" || regra === "farm_gpm") return TAREFA.farm(total, METAS[ficha?.funcao ?? "core"].dez);
  if (regra === "morte") return TAREFA.morte(total);
  if (regra === "luta_perdida") return TAREFA.luta(total);
  if (regra === "rota_10" || regra === "lh_10") return TAREFA.rota(total);
  if (regra === "recompra") return TAREFA.recompra(total);
  if (regra === "visao") return TAREFA.visao();
  if (regra === "item") {
    const chave = String(primeiro?.medida.chave ?? "");
    return TAREFA.item(nomeDoItem(chave) ?? chave, Number(primeiro?.medida.meta ?? 0));
  }
  if (regra === "mediana") return TAREFA.mediana(NOME_DA_ESTATISTICA[String(primeiro?.medida.stat ?? "")] ?? "o ouro por minuto");
  return TAREFA.nota();
}

/** A tarefa da regra cujos erros somam mais ouro; sem ouro, a do primeiro erro; sem erro, manter. */
function tarefaDe(erros: Constatacao[], ficha: Ficha | null): Tarefa {
  if (erros.length === 0) return { regra: "manter", texto: TAREFA.manter() };
  const somas = new Map<RegraId, number>();
  for (const c of erros) somas.set(c.regra, (somas.get(c.regra) ?? 0) + (c.ouro ?? 0));
  const ordenados = [...erros].sort(ordem);
  const [regra, total] = [...somas.entries()].reduce((a, b) => (b[1] > a[1] ? b : a));
  const escolhida = total > 0 ? regra : (ordenados[0]?.regra ?? regra);
  return { regra: escolhida, texto: textoDaTarefa(escolhida, somas.get(escolhida) ?? 0, ordenados, ficha) };
}

export function resumir(constatacoes: Constatacao[], ficha: Ficha | null = null): RelatorioPartida["resumo"] {
  const erros = constatacoes.filter((c) => c.tipo === "erro");
  return {
    acertos: melhoresPorGrupo(constatacoes.filter((c) => c.tipo === "acerto")),
    erros: melhoresPorGrupo(erros),
    tarefa: tarefaDe(erros, ficha),
  };
}

export function constatacoesDa(f: Ficha, ctx: ContextoRelatorio): Constatacao[] {
  return [
    ...regraFarm(f),
    ...regraGpm(f),
    ...regraRota(f),
    ...regraMortes(f),
    ...regraRecompra(f),
    ...regraLutas(f),
    ...regraVisao(f),
    ...regraItens(f, ctx.metaItens),
    ...regraMediana(f, ctx.medianas),
    ...regraNota(f),
  ];
}

/** O valor do jogador na stat: o `raw` do benchmarks da partida, com fallback para gpm/xpm da ficha. */
function valorDoJogador(f: Ficha, stat: StatMediana): number | null {
  const bench = isRaw(f.eu.benchmarks) ? f.eu.benchmarks : null;
  const b = bench && isRaw(bench[stat]) ? num(bench[stat].raw) : null;
  if (b !== null) return b;
  if (stat === "gold_per_min") return f.gpm;
  if (stat === "xp_per_min") return f.xpm;
  return null;
}

/**
 * O comparativo só de exibição: o benchmark de faixa alta do ctx + os valores
 * do jogador nas stats da função dele. undefined sem benchmark, sem valor
 * em nenhuma stat, ou sem stat em comum — a seção some, o relatório segue.
 * Não cria constatação e não passa por `resumir`.
 */
function comparativoDe(f: Ficha, ctx: ContextoRelatorio): ComparativoBenchmark | undefined {
  const b = ctx.benchmarkAltoNivel;
  if (!b) return undefined;
  const valores: Partial<Record<StatMediana, number>> = {};
  for (const stat of STATS_DA_FUNCAO[f.funcao]) {
    if (!b.stats[stat]) continue;
    const valor = valorDoJogador(f, stat);
    if (valor !== null) valores[stat] = valor;
  }
  if (Object.keys(valores).length === 0) return undefined;
  return { ...b, valores };
}

export function montarRelatorio(match: Raw, index: number, opts: { fonte: "ranked" | "liga"; posicaoAtribuida?: number | null }, ctx: ContextoRelatorio): RelatorioPartida {
  const f = montarFicha(match, index, opts);
  const constatacoes = constatacoesDa(f, ctx);
  const comparativo = comparativoDe(f, ctx);
  return {
    versao: RELATORIO_VERSAO,
    partida: {
      id: f.matchId,
      fonte: f.fonte,
      heroiId: f.heroiId,
      posicao: f.posicao,
      funcao: f.funcao,
      faixa: f.faixa,
      vitoria: f.vitoria,
      duracaoS: f.duracaoS,
      analisada: f.analisada,
      nota: f.nota,
      kda: f.kda,
      gpm: f.gpm,
      xpm: f.xpm,
    },
    constatacoes,
    resumo: resumir(constatacoes, f),
    ...(comparativo ? { comparativo } : {}),
  };
}
