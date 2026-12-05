// O benchmark de faixa alta por herói, a partir de /benchmarks da OpenDota.
// Módulo puro e autocontido (sem imports do repo): lê o JSON de /benchmarks,
// extrai mediana/p10/p90 por stat, aplica a cadeia de fallback 8 -> 7 e
// compara o valor do jogador com a mediana. Nada aqui muda regra nenhuma
// do Relatório: o resultado vira só a camada de exibição `comparativo`.
//
// VERIFICADO AO VIVO em 05/12/2026 (https://api.opendota.com/api/benchmarks):
//   ?hero_id=1            -> valores presentes (GPM p50 609, todas as medalhas)
//   ?hero_id=1&bracket=1  -> valores presentes (GPM p50 545, Herald)
//   ?hero_id=1&bracket=7  -> valores presentes (GPM p50 651, Divine)
//   ?hero_id=1&bracket=8  -> TODOS os valores null (o bucket Immortal está vazio)
// Por isso a cadeia de fallback é 8 -> 7, e cada resultado carrega DE ONDE
// veio o número: a UI rotula "Divine", nunca "Immortal", quando o número
// veio do 7. O parâmetro `role` (core/support) NÃO foi verificado ao vivo;
// não usar até verificar. Não há fallback para "todas as medalhas" na v1:
// essa comparação já existe (regraMediana) e não se duplica aqui.

/** As faixas da OpenDota: 1 Herald ... 7 Divine, 8 Immortal. */
export const BRACKET_DIVINO = 7;
export const BRACKET_IMORTAL = 8;

/** As 6 estatísticas que o Relatório usa (o mesmo STATS_MEDIANA de relatorio/tipos.ts). */
export type StatBenchmark =
  | "gold_per_min"
  | "xp_per_min"
  | "last_hits_per_min"
  | "hero_damage_per_min"
  | "tower_damage"
  | "hero_healing_per_min";

export const STATS_BENCHMARK: readonly StatBenchmark[] = [
  "gold_per_min",
  "xp_per_min",
  "last_hits_per_min",
  "hero_damage_per_min",
  "tower_damage",
  "hero_healing_per_min",
] as const;

export interface FaixaBenchmark {
  /** A mediana (percentil 50). */
  mediana: number;
  p10: number | null;
  p90: number | null;
}

export type BenchmarkPorStat = Partial<Record<StatBenchmark, FaixaBenchmark>>;

export type RotuloBenchmark = "Immortal" | "Divine" | "Todas as medalhas";

export interface BenchmarkEscolhido {
  /** O bracket que deu os números (8, 7 ou null = sem filtro). */
  bracket: number | null;
  rotulo: RotuloBenchmark;
  dados: BenchmarkPorStat;
}

/**
 * O benchmark de faixa alta de um herói, pronto para entrar no ContextoRelatorio.
 * `bracket` é 7 ou 8 (nunca null na v1: sem dados nos dois, o servidor devolve null
 * e o relatório segue sem comparativo).
 */
export interface BenchmarkAltoNivel {
  heroiId: number;
  funcao: "core" | "suporte";
  bracket: 7 | 8;
  rotulo: "Divine" | "Immortal";
  stats: BenchmarkPorStat;
}

/** O comparativo que vai guardado no relatório: o benchmark + os valores do jogador. */
export interface ComparativoBenchmark extends BenchmarkAltoNivel {
  valores: Partial<Record<StatBenchmark, number>>;
}

type Ponto = { percentile: number; value: number | null };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** O valor do percentil alvo na lista de /benchmarks; null sem o ponto ou sem valor. */
export function medianaDe(lista: readonly Ponto[] | undefined, alvo = 0.5): number | null {
  if (!lista) return null;
  const ponto = lista.find((p) => p.percentile === alvo);
  return ponto ? num(ponto.value) : null;
}

/**
 * O JSON de /benchmarks ({ hero_id, result: { <stat>: [{ percentile, value }] } })
 * em mediana/p10/p90 por stat. null quando o JSON não tem a forma (ou veio todo null,
 * como o bracket 8 hoje: nesse caso cada stat some da saída).
 */
export function lerBenchmarks(raw: unknown): BenchmarkPorStat | null {
  const result = isRecord(raw) ? raw.result : null;
  if (!isRecord(result)) return null;
  const out: BenchmarkPorStat = {};
  for (const stat of STATS_BENCHMARK) {
    const lista = Array.isArray(result[stat])
      ? (result[stat] as Ponto[]).filter((p) => isRecord(p) && typeof p.percentile === "number")
      : [];
    const mediana = medianaDe(lista, 0.5);
    if (mediana === null) continue;
    out[stat] = { mediana, p10: medianaDe(lista, 0.1), p90: medianaDe(lista, 0.9) };
  }
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * A cadeia de fallback 8 -> 7 (-> todas as medalhas, se passada). Recebe os
 * resultados na ordem de preferência (ex.: [bracket 8, bracket 7]) e devolve o
 * primeiro que tem dados, com o rótulo certo. null quando nenhum tem dados.
 */
export function escolherBenchmark(
  resultados: readonly { bracket: number | null; dados: BenchmarkPorStat | null }[],
): BenchmarkEscolhido | null {
  for (const r of resultados) {
    if (!r.dados || Object.keys(r.dados).length === 0) continue;
    const rotulo: RotuloBenchmark =
      r.bracket === BRACKET_IMORTAL ? "Immortal" : r.bracket === BRACKET_DIVINO ? "Divine" : "Todas as medalhas";
    return { bracket: r.bracket, rotulo, dados: r.dados };
  }
  return null;
}

export interface ComparacaoBenchmark {
  stat: StatBenchmark;
  /** O valor do jogador menos a mediana (negativo: abaixo). */
  diferenca: number;
  /** O ouro a mais ou a menos na partida, para gold_per_min; null nas outras stats. */
  custoOuro: number | null;
  /** true quando o jogador está acima da mediana da faixa alta. */
  acima: boolean;
}

/**
 * O valor do jogador contra a mediana da faixa alta. O custo em ouro só existe
 * para gold_per_min (diferença de GPM vezes os minutos da partida).
 */
export function compararComBenchmark(
  stat: StatBenchmark,
  valor: number,
  minutos: number,
  bench: FaixaBenchmark,
): ComparacaoBenchmark {
  const diferenca = Math.round((valor - bench.mediana) * 100) / 100;
  return {
    stat,
    diferenca,
    custoOuro: stat === "gold_per_min" && minutos > 0 ? Math.round(diferenca * minutos) : null,
    acima: diferenca >= 0,
  };
}
