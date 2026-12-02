// Vocabulário da conduta da liga (spec em docs/conduta/spec.md): motivos, punições, a tabela de degraus e a
// configuração. Os padrões espelham o que a migration 240 grava; o banco manda, isto é o fallback e o tipo.

export const MOTIVOS_DENUNCIA = ["abandono", "afk", "destruir_item", "entregar", "comunicacao_toxica", "atrapalhar"] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number];

// "desconexao" só nasce do dado (queda com volta); ninguém denuncia queda de luz.
export const MOTIVOS = [...MOTIVOS_DENUNCIA, "desconexao"] as const;
export type Motivo = (typeof MOTIVOS)[number];

export const PUNICOES = ["aviso", "baixa_prioridade", "suspensao", "banimento"] as const;
export type Punicao = (typeof PUNICOES)[number];

export interface Degrau {
  degrau: number;
  punicao: Punicao;
  /** Partidas de baixa prioridade (só na baixa prioridade). */
  partidas: number | null;
  /** Dias de suspensão (só na suspensão). */
  dias: number | null;
}

export interface ConfigConduta {
  janelaDegrausDias: number;
  toleranciaDias: number;
  toleranciaAbandonoClicado: boolean;
  desconexaoMinimaSegundos: number;
  vendaItensMinima: number;
  denunciaJanelaHoras: number;
  /** null = sem teto: a baixa prioridade só acaba com as partidas, como na Valve. */
  baixaPrioridadeTetoDias: number | null;
  avisoFilaMinimo: number;
  avisoFilaTotal: number;
  avisoFilaIntervaloMinutos: number;
  /** Degrau em que começa a punição automática de quem clicou em abandonar (saída 3). */
  degrauInicialAbandonoClicado: number;
  /** Degrau em que começa a punição automática do AFK (saída 4). */
  degrauInicialAfk: number;
  /** Degrau em que começa o abandono por queda (saída 2) que não ganhou a tolerância. */
  degrauInicialAbandonoQueda: number;
}

export const CONFIG_PADRAO: ConfigConduta = {
  janelaDegrausDias: 180,
  toleranciaDias: 30,
  toleranciaAbandonoClicado: false,
  desconexaoMinimaSegundos: 120,
  vendaItensMinima: 3000,
  denunciaJanelaHoras: 72,
  baixaPrioridadeTetoDias: 7,
  avisoFilaMinimo: 6,
  avisoFilaTotal: 10,
  avisoFilaIntervaloMinutos: 30,
  degrauInicialAbandonoClicado: 2,
  degrauInicialAfk: 2,
  degrauInicialAbandonoQueda: 1,
};

export const DEGRAUS_PADRAO: Degrau[] = [
  { degrau: 1, punicao: "aviso", partidas: null, dias: null },
  { degrau: 2, punicao: "baixa_prioridade", partidas: 3, dias: null },
  { degrau: 3, punicao: "suspensao", partidas: null, dias: 7 },
  { degrau: 4, punicao: "banimento", partidas: null, dias: null },
];

/** Saídas da Valve (leaver_status do GetMatchDetails). */
export const SAIDA = {
  nenhuma: 0,
  desconectadoSemAbandono: 1,
  desconectadoDemais: 2,
  abandonou: 3,
  afk: 4,
  nuncaConectou: 5,
  nuncaConectouDemais: 6,
} as const;

export const DIA_MS = 86_400_000;
