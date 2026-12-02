// As regras da busca de jogador pelo nick (src/lib/busca/jogadores.ts): o texto que vale buscar, o curinga do ILIKE
// tratado como letra e a ordem dos achados. Lógica pura.

import { termo, type Termo } from "./texto";

/** O jogador achado, como vai para o navegador: só o público. */
export interface JogadorBusca {
  nome: string;
  avatar: string | null;
  /** O perfil público: /perfil/<handle>. */
  href: string;
}

/** Nick tem de 2 a 32 letras (o limite do Discord): fora disso não há o que buscar. */
export const NICK_MIN = 2;
export const NICK_MAX = 32;

// Caractere de controle ou invisível (espaço de largura zero, marca de direção).
const INVISIVEL = /[\p{Cc}\p{Cf}]/gu;

export function limparNick(texto: string): string | null {
  const nick = texto.normalize("NFC").replace(INVISIVEL, "").replace(/\s+/g, " ").trim();
  const tamanho = [...nick].length;
  return tamanho >= NICK_MIN && tamanho <= NICK_MAX ? nick : null;
}

/** Busca literal: "%" e "_" do nick não viram curinga do ILIKE. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function notaDoNick(consulta: Termo, nome: string): number {
  const t = termo(nome);
  if (!consulta.compacto || !t.compacto.includes(consulta.compacto)) return 0;
  if (t.compacto === consulta.compacto) return 4;
  if (t.compacto.startsWith(consulta.compacto)) return 3;
  if (t.palavras.some((p) => p.startsWith(consulta.compacto))) return 2;
  return 1;
}

/**
 * Nick igual primeiro, depois o começo do nick, o começo de uma palavra e o pedaço; no empate, o mais curto. Fica de
 * fora quem não tem o que se digitou no nick que o site mostra: o endereço do perfil acha "João" por "joao", mas o
 * endereço é fixo e pode ser de um nick antigo.
 */
export function ordenarPorNick<T extends { nome: string }>(consulta: string, itens: readonly T[]): T[] {
  const q = termo(consulta);
  return itens
    .map((item) => ({ item, nota: notaDoNick(q, item.nome) }))
    .filter(({ nota }) => nota > 0)
    .sort((a, b) => b.nota - a.nota || a.item.nome.length - b.item.nome.length || a.item.nome.localeCompare(b.item.nome, "pt"))
    .map(({ item }) => item);
}
