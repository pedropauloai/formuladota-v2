// Minhas partidas e o Relatório FORMULADOTA (spec: docs/battlepass/analise.md): os números da importação das ranked e do
// relatório num lugar só. Mudar um número aqui muda o comportamento; o porquê de cada um está no spec.

const MINUTO = 60_000;

export const ANALISE = {
  /** Ranked importadas por lista: as 20 mais recentes. */
  listaLimite: 20,
  /** Só as dos últimos 60 dias: a primeira lista não varre o histórico inteiro. */
  listaDias: 60,
  /** A página busca na hora quando a lista do assinante passou disso. */
  listaPaginaMs: 10 * MINUTO,
  /** O cron renova a lista de cada assinante nesse intervalo. */
  listaCronMs: 3 * 60 * MINUTO,
  /** Listas que o cron renova por rodada (cada uma é 1 chamada à OpenDota). */
  listasPorRodada: 2,
  /** Partidas que a página busca inteiras logo depois da lista (o resto o cron completa). */
  partidasNaHora: 4,
  /** Idas à OpenDota por rodada do cron para completar partidas (a mesma regra do placar da galera). */
  idasPorRodada: 3,
  /** Partidas sem dono (o jogador saiu ou era de teste) que o cron apaga por rodada, depois de 1 dia. */
  orfasPorRodada: 10,
  orfaDepoisMs: 24 * 60 * MINUTO,
  /** A mediana do herói (/benchmarks da OpenDota) vale 7 dias no cache. */
  medianaMs: 7 * 24 * 60 * MINUTO,
  /** Relatórios por assinante por mês: sem limite, porque o relatório é conta local e não custa nada. */
  relatoriosPorMes: null as number | null,
  /** Relatórios grátis para quem não assina e nunca teve relatório. */
  relatoriosGratis: 1,
} as const;

/** O bucket privado com o JSON de cada ranked em gzip (migration 227). */
export const RANKED_BUCKET = "ranked-partidas";

export function rankedPath(dotaMatchId: number): string {
  return `${dotaMatchId}.json.gz`;
}
