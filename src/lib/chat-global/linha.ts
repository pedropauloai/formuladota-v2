// A linha pública do chat global, a mesma que o banco monta (_chat_global_linha, migration 300): id, autor, nick, foto,
// texto e hora, e nada mais. O que chega pelo Broadcast passa por aqui antes de ir à tela; o que não tem esse formato
// fica de fora, e campo a mais é descartado.

import { z } from "zod";
import { TEXTO_MAX } from "./regras";

export const LinhaGlobalSchema = z.object({
  id: z.number().int().positive(),
  autorId: z.string().uuid(),
  nick: z.string().max(120),
  foto: z.string().max(2000).nullable(),
  texto: z.string().min(1).max(TEXTO_MAX * 2),
  em: z.string().min(10).max(40),
});

export type LinhaGlobal = z.infer<typeof LinhaGlobalSchema>;

/** Até quantas a tela guarda: a lista abre com as 50 últimas e cresce com as que chegam. */
export const LINHAS_NA_TELA = 200;

export function lerLinha(bruto: unknown): LinhaGlobal | null {
  const r = LinhaGlobalSchema.safeParse(bruto);
  if (!r.success) return null;
  // O texto tem até 300 letras (o banco confere); o limite do schema em unidades de UTF-16 deixa passar emoji.
  return [...r.data.texto].length > TEXTO_MAX ? null : r.data;
}

export function lerLinhas(bruto: unknown): LinhaGlobal[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.map(lerLinha).filter((l): l is LinhaGlobal => l !== null);
}

/** Junta sem repetir (a primeira cópia de cada id fica), na ordem do banco, só as últimas `max`. */
export function mesclarLinhas(atual: LinhaGlobal[], novas: LinhaGlobal[], max = LINHAS_NA_TELA): LinhaGlobal[] {
  const porId = new Map<number, LinhaGlobal>();
  for (const l of [...atual, ...novas]) if (!porId.has(l.id)) porId.set(l.id, l);
  return [...porId.values()].sort((a, b) => a.id - b.id).slice(-max);
}

export function tirarLinha(atual: LinhaGlobal[], id: number): LinhaGlobal[] {
  return atual.filter((l) => l.id !== id);
}

/** A leitura nova manda no que ela cobre (a apagada enquanto a conexão estava fora some); fica o que chegou depois dela. */
export function substituirPelaLeitura(atual: LinhaGlobal[], lida: LinhaGlobal[], max = LINHAS_NA_TELA): LinhaGlobal[] {
  const ultimaLida = lida.reduce((m, l) => Math.max(m, l.id), 0);
  return mesclarLinhas(lida, atual.filter((l) => l.id > ultimaLida), max);
}
