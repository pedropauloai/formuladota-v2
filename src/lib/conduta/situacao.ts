// A situação do jogador na liga a partir do extrato de conduta (spec, "Telas" e "Fila da liga"). Regra pura: a aba
// Conduta do perfil e a entrada na fila leem por aqui. A trava de verdade mora no banco (migration 241), que aplica
// a mesma definição de suspenso e banido.

import { DIA_MS, type Motivo, type Punicao } from "./regras";
import type { EntradaHistorico } from "./degraus";

export interface EntradaExtrato {
  id: string;
  criadoEm: Date;
  motivo: Motivo;
  punicao: Punicao;
  degrau: number | null;
  tolerancia: boolean;
  partidas: number | null;
  cumpridas: number;
  dias: number | null;
  ate: Date | null;
  revogadoEm: Date | null;
  dotaMatchId: string | null;
  origem: "automatica" | "admin";
}

export type Situacao =
  | { tipo: "livre" }
  | { tipo: "aviso"; desde: Date }
  | { tipo: "baixa_prioridade"; restantes: number; ate: Date | null }
  | { tipo: "suspenso"; ate: Date }
  | { tipo: "banido"; desde: Date };

export type BloqueioFila = { codigo: "suspenso"; ate: Date } | { codigo: "banido" };

/** Aviso recente aparece na situação; mais velho só fica no extrato. */
const AVISO_VISIVEL_DIAS = 30;

function baixaPrioridade(ativas: EntradaExtrato[], agora: Date): Situacao | null {
  const valendo = ativas.filter(
    (e) => e.punicao === "baixa_prioridade" && (e.ate === null || e.ate > agora) && (e.partidas ?? 0) > e.cumpridas
  );
  if (valendo.length === 0) return null;
  const restantes = valendo.reduce((s, e) => s + (e.partidas ?? 0) - e.cumpridas, 0);
  // Sem teto numa delas, só as partidas encerram: não há data a mostrar.
  const ate = valendo.some((e) => e.ate === null) ? null : new Date(Math.max(...valendo.map((e) => e.ate!.getTime())));
  return { tipo: "baixa_prioridade", restantes, ate };
}

export function situacaoAtual(extrato: EntradaExtrato[], agora: Date): Situacao {
  const ativas = extrato.filter((e) => e.revogadoEm === null);
  const banimentos = ativas.filter((e) => e.punicao === "banimento");
  if (banimentos.length > 0) return { tipo: "banido", desde: new Date(Math.min(...banimentos.map((e) => e.criadoEm.getTime()))) };
  const suspensoes = ativas.filter((e) => e.punicao === "suspensao" && e.ate !== null && e.ate > agora);
  if (suspensoes.length > 0) return { tipo: "suspenso", ate: new Date(Math.max(...suspensoes.map((e) => e.ate!.getTime()))) };
  const baixa = baixaPrioridade(ativas, agora);
  if (baixa) return baixa;
  const desde = agora.getTime() - AVISO_VISIVEL_DIAS * DIA_MS;
  const avisos = ativas.filter((e) => e.punicao === "aviso" && e.criadoEm.getTime() >= desde);
  if (avisos.length > 0) return { tipo: "aviso", desde: new Date(Math.max(...avisos.map((e) => e.criadoEm.getTime()))) };
  return { tipo: "livre" };
}

/** Suspenso e banido ficam fora da fila; baixa prioridade entra (e só joga com outros de baixa prioridade). */
export function bloqueioDaFila(situacao: Situacao): BloqueioFila | null {
  if (situacao.tipo === "suspenso") return { codigo: "suspenso", ate: situacao.ate };
  if (situacao.tipo === "banido") return { codigo: "banido" };
  return null;
}

export function mensagemBloqueioFila(bloqueio: BloqueioFila, data: (d: Date) => string): string {
  const onde = "Veja o porquê na aba Conduta do seu perfil.";
  if (bloqueio.codigo === "banido") return `Você está banido da liga. ${onde}`;
  return `Você está suspenso da liga até ${data(bloqueio.ate)}. ${onde}`;
}

/** O que a escada precisa de cada linha do extrato. */
export function historicoDoExtrato(extrato: EntradaExtrato[]): EntradaHistorico[] {
  return extrato.map((e) => ({ criadoEm: e.criadoEm, motivo: e.motivo, tolerancia: e.tolerancia, degrau: e.degrau, revogado: e.revogadoEm !== null }));
}
