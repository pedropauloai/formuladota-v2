// Degraus e tolerância da conduta da liga (spec, seções "Degraus" e "Tolerância"). Regra pura: o cron e a ação do
// admin decidem com isto; o banco confere na gravação se o histórico mudou entre a leitura e a escrita e se a punição
// automática respeitou o degrau inicial (_conduta_gravar_punicao, migration 243).

import { DIA_MS, SAIDA, type ConfigConduta, type Degrau, type Motivo, type Punicao } from "./regras";

export interface EntradaHistorico {
  criadoEm: Date;
  motivo: Motivo;
  tolerancia: boolean;
  /** null = aviso tolerado, que não sobe a escada. */
  degrau: number | null;
  revogado: boolean;
}

export interface Ocorrencia {
  motivo: Motivo;
  /** leaver_status da Valve, quando a ocorrência vem do dado. */
  saidaValve?: number | null;
}

export interface Decisao {
  punicao: Punicao;
  degrau: number | null;
  tolerancia: boolean;
  partidas: number | null;
  dias: number | null;
  ate: Date | null;
  /** Punições que contavam quando a decisão foi tomada: o banco recusa a gravação se o número mudou. */
  contagem: number;
}

/** As punições que sobem a escada agora: não toleradas, não revogadas, com degrau e dentro da janela. */
function queContam(historico: EntradaHistorico[], config: ConfigConduta, agora: Date): EntradaHistorico[] {
  const desde = agora.getTime() - config.janelaDegrausDias * DIA_MS;
  return historico.filter((e) => !e.revogado && !e.tolerancia && e.degrau !== null && e.criadoEm.getTime() >= desde);
}

export function contarDegraus(historico: EntradaHistorico[], config: ConfigConduta, agora: Date): number {
  return queContam(historico, config, agora).length;
}

/** O degrau em que a pessoa está: o mais alto que recebeu na janela, nunca abaixo do número de punições que contam. */
export function posicaoNaEscada(historico: EntradaHistorico[], config: ConfigConduta, agora: Date): number {
  const contam = queContam(historico, config, agora);
  // O máximo com a contagem mantém a escada de antes para quem nunca pulou degrau.
  return Math.max(contam.length, ...contam.map((e) => e.degrau ?? 0));
}

function escada(degraus: Degrau[]): Degrau[] {
  // Tabela vazia é erro de configuração: punir sem regra seria inventar a punição.
  if (degraus.length === 0) throw new Error("A tabela de degraus da conduta está vazia.");
  return [...degraus].sort((a, b) => a.degrau - b.degrau);
}

/** O degrau da tabela com esse número (ou o primeiro acima dele); passou do último, o último é o teto. */
function degrauDeNumero(degraus: Degrau[], numero: number): Degrau {
  const ordem = escada(degraus);
  return ordem.find((d) => d.degrau >= numero) ?? ordem[ordem.length - 1]!;
}

/** O degrau seguinte ao que a pessoa está (é o que o admin vê sugerido). */
export function proximoDegrau(historico: EntradaHistorico[], degraus: Degrau[], config: ConfigConduta, agora: Date): Degrau {
  return degrauDeNumero(degraus, posicaoNaEscada(historico, config, agora) + 1);
}

/** A punição de um degrau, com o prazo: suspensão vence nos dias dela, baixa prioridade no teto (se houver). */
export function decisaoDoDegrau(degrau: Degrau, config: ConfigConduta, agora: Date, contagem: number): Decisao {
  const emDias = (d: number) => new Date(agora.getTime() + d * DIA_MS);
  const suspensao = degrau.punicao === "suspensao";
  const baixa = degrau.punicao === "baixa_prioridade";
  let ate: Date | null = null;
  if (suspensao && degrau.dias) ate = emDias(degrau.dias);
  if (baixa && config.baixaPrioridadeTetoDias) ate = emDias(config.baixaPrioridadeTetoDias);
  return {
    punicao: degrau.punicao,
    degrau: degrau.degrau,
    tolerancia: false,
    partidas: baixa ? degrau.partidas : null,
    dias: suspensao ? degrau.dias : null,
    ate,
    contagem,
  };
}

const ABANDONOS: readonly Motivo[] = ["abandono", "afk"];

/** Nenhum abandono nem AFK (tolerado ou não, só não revogado) dentro dos dias de tolerância. */
function abandonoIsolado(historico: EntradaHistorico[], config: ConfigConduta, agora: Date): boolean {
  const desde = agora.getTime() - config.toleranciaDias * DIA_MS;
  return !historico.some((e) => !e.revogado && ABANDONOS.includes(e.motivo) && e.criadoEm.getTime() >= desde);
}

function toleravel(o: Ocorrencia, historico: EntradaHistorico[], config: ConfigConduta, agora: Date): boolean {
  if (o.motivo === "desconexao") return true;
  if (o.motivo !== "abandono") return false;
  const porQueda = o.saidaValve === SAIDA.desconectadoDemais;
  const porClique = o.saidaValve === SAIDA.abandonou && config.toleranciaAbandonoClicado;
  return (porQueda || porClique) && abandonoIsolado(historico, config, agora);
}

/** Onde a punição automática começa: abandono de propósito e AFK no degrau da configuração (padrão 2). */
function degrauInicial(o: Ocorrencia, config: ConfigConduta): number {
  if (o.motivo === "afk") return config.degrauInicialAfk;
  if (o.motivo !== "abandono") return 1;
  return o.saidaValve === SAIDA.abandonou ? config.degrauInicialAbandonoClicado : config.degrauInicialAbandonoQueda;
}

/** A punição automática (só abandono, AFK e desconexão chegam aqui): tolerância primeiro, depois a escada. */
export function decidirAutomatica(
  ocorrencia: Ocorrencia,
  historico: EntradaHistorico[],
  degraus: Degrau[],
  config: ConfigConduta,
  agora: Date
): Decisao {
  const contagem = contarDegraus(historico, config, agora);
  if (toleravel(ocorrencia, historico, config, agora)) {
    return { punicao: "aviso", degrau: null, tolerancia: true, partidas: null, dias: null, ate: null, contagem };
  }
  const numero = Math.max(degrauInicial(ocorrencia, config), posicaoNaEscada(historico, config, agora) + 1);
  return decisaoDoDegrau(degrauDeNumero(degraus, numero), config, agora, contagem);
}
