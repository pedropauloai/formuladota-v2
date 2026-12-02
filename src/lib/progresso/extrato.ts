// O extrato de XP e Shards (tabela progresso_extrato, migration 218) como a tela mostra: o motivo de cada linha
// em português (XP_SOURCE_LABELS), o detalhe quando acrescenta algo e o valor com sinal. Regra pura.

import { XP_SOURCE_LABELS } from "@/lib/levels";

/** Quantas linhas o /progresso lê de uma vez (as mais novas). */
export const EXTRATO_LIMITE = 50;

/** XP de cada pergunta nova certa do quiz (o mesmo valor de antes do extrato). */
export const XP_POR_PERGUNTA_DO_QUIZ = 22;

export interface LinhaExtrato {
  id: number;
  xp: number;
  shards: number;
  origem: string;
  descricao: string;
  nivel: number | null;
  criadoEm: string;
}

// Prefixos que o banco grava na descrição e que o título da linha já diz.
const PREFIXOS = ["Compra: ", "Reembolso: "];

// Origens em que a descrição repete o título.
const SEM_DETALHE = new Set(["saldo_anterior", "party", "quiz"]);

/** Título (o motivo) e detalhe (o que foi: o produto, o nível, o marco) de uma linha do extrato. */
export function rotuloDaLinha(linha: Pick<LinhaExtrato, "origem" | "descricao">): { titulo: string; detalhe: string | null } {
  const titulo = XP_SOURCE_LABELS[linha.origem] ?? linha.descricao;
  if (SEM_DETALHE.has(linha.origem)) return { titulo, detalhe: null };
  const prefixo = PREFIXOS.find((p) => linha.descricao.startsWith(p));
  const detalhe = (prefixo ? linha.descricao.slice(prefixo.length) : linha.descricao).trim();
  if (!detalhe || detalhe.toLocaleLowerCase("pt-BR") === titulo.toLocaleLowerCase("pt-BR")) return { titulo, detalhe: null };
  return { titulo, detalhe };
}

/** A linha que não mexe em nada (o nível que nasceu pago, sem crédito) fica fora da tela. */
export function linhasVisiveis<T extends Pick<LinhaExtrato, "xp" | "shards">>(linhas: T[]): T[] {
  return linhas.filter((l) => l.xp !== 0 || l.shards !== 0);
}

const NUMERO = new Intl.NumberFormat("pt-BR");

/** "+200", "−400" (sinal de menos de verdade) ou "" quando é zero. */
export function comSinal(valor: number): string {
  if (valor === 0) return "";
  return `${valor > 0 ? "+" : "−"}${NUMERO.format(Math.abs(valor))}`;
}

/** Número no formato da tela (saldo de Shards, XP): "1.300". */
export function formatarNumero(valor: number): string {
  return NUMERO.format(valor);
}

/** Chave da pergunta do quiz no extrato: a mesma pergunta dá XP uma vez só por pessoa. */
export function chaveDoQuiz(userId: string, perguntaId: string): string {
  return `${userId}:${perguntaId}`;
}

interface LinhaDoBanco {
  id: number;
  xp: number;
  shards: number;
  origem: string;
  descricao: string;
  nivel: number | null;
  criado_em: string;
}

/** Linha do banco (snake_case) para a da tela. */
export function paraLinhaExtrato(row: LinhaDoBanco): LinhaExtrato {
  return {
    id: row.id,
    xp: row.xp,
    shards: row.shards,
    origem: row.origem,
    descricao: row.descricao,
    nivel: row.nivel,
    criadoEm: row.criado_em,
  };
}
