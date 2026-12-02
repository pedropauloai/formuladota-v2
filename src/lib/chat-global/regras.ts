// As regras de quem escreve no chat global (spec docs/comunicacao/chat-global.md): tamanho, silêncio, ritmo de uma
// mensagem a cada 3 s, repetição da última em até 5 minutos e a lista de palavras da conduta. Puras: o navegador usa as
// que conhece (o próprio silêncio e a última mensagem) para avisar na hora, o servidor usa a lista antes de gravar, e o
// banco confere de novo o silêncio, o ritmo e a repetição ao gravar (chat_global_enviar, migration 300).

import { acharPalavras, normalizarTexto, type ListaDePalavras } from "@/lib/conduta/palavras";

export const TEXTO_MAX = 300;
export const RITMO_MS = 3_000;
export const REPETICAO_MS = 5 * 60_000;
export const DURACOES = ["1h", "1d", "7d", "sempre"] as const;
export type Duracao = (typeof DURACOES)[number];
/** Os motivos de denúncia da sala de voz, os mesmos que o banco aceita (chat_global_denuncias). */
export const MOTIVOS_DENUNCIA = ["assedio", "conteudo_sexual", "menor_em_risco", "ameaca", "discriminacao", "spam", "outro"] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number];

/** Uma linha de silêncio como o banco guarda: até quando (nulo = para sempre) e se o admin tirou. */
export interface SilencioLinha {
  ate: string | null;
  revogadoEm: string | null;
}

export type Recusa = "vazia" | "longa" | "silenciado" | "ritmo" | "repetida" | "palavra";

export type Decisao =
  | { ok: true; texto: string; chave: string }
  | { ok: false; motivo: Recusa; esperaMs?: number; ate?: string | null; termos?: string[] };

// Caractere de controle (fora o espaço, que vira espaço simples): não serve numa linha de chat.
const CONTROLE = /[\p{Cc}]/gu;

/** Uma linha só: espaços, tabulações e quebras viram um espaço, e as pontas saem. */
export function limparTexto(bruto: string): string {
  return bruto.replace(/\s+/g, " ").replace(CONTROLE, "").trim();
}

/** A chave que diz se duas mensagens são a mesma: sem maiúscula, acento e pontuação (a normalização da lista). Mensagem
 *  sem letra nem número (só emoji) compara pelo próprio texto. */
export function chaveDaRepeticao(texto: string): string {
  const limpo = limparTexto(texto);
  return (normalizarTexto(limpo) || limpo.toLowerCase()).slice(0, TEXTO_MAX);
}

/** Quanto falta para a próxima mensagem, em ms (0 = pode mandar). */
export function esperaDoRitmo(ultimaEm: number | null, agora: number): number {
  if (ultimaEm === null) return 0;
  return Math.max(0, ultimaEm + RITMO_MS - agora);
}

/** O silêncio que vale agora: o para sempre vence; entre os com prazo, o que acaba mais tarde. */
export function silencioAtivo(silencios: SilencioLinha[], agora: number): { ate: string | null } | null {
  const vigentes = silencios.filter((s) => !s.revogadoEm && (s.ate === null || Date.parse(s.ate) > agora));
  if (vigentes.length === 0) return null;
  if (vigentes.some((s) => s.ate === null)) return { ate: null };
  const ate = vigentes.map((s) => s.ate as string).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  return { ate };
}

export interface Entrada {
  texto: string;
  agora: number;
  /** A última mensagem da própria pessoa, quando quem decide a conhece (o navegador). */
  ultima?: { chave: string; em: number } | null;
  /** Os silêncios da própria pessoa, quando quem decide os conhece. */
  silencios?: SilencioLinha[];
  /** A lista de palavras, que só o servidor tem. */
  lista?: ListaDePalavras | null;
}

/** A decisão de mandar, parando na primeira recusa: tamanho, silêncio, ritmo, repetição e lista. */
export function decidirEnvio(e: Entrada): Decisao {
  const texto = limparTexto(e.texto);
  if (!texto) return { ok: false, motivo: "vazia" };
  if ([...texto].length > TEXTO_MAX) return { ok: false, motivo: "longa" };
  const silencio = silencioAtivo(e.silencios ?? [], e.agora);
  if (silencio) return { ok: false, motivo: "silenciado", ate: silencio.ate };
  const chave = chaveDaRepeticao(texto);
  if (e.ultima) {
    const espera = esperaDoRitmo(e.ultima.em, e.agora);
    if (espera > 0) return { ok: false, motivo: "ritmo", esperaMs: espera };
    if (e.ultima.chave === chave && e.agora - e.ultima.em < REPETICAO_MS) return { ok: false, motivo: "repetida" };
  }
  if (e.lista) {
    const termos = acharPalavras(texto, e.lista);
    if (termos.length > 0) return { ok: false, motivo: "palavra", termos };
  }
  return { ok: true, texto, chave };
}
