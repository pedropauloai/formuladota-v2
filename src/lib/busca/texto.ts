// Como a busca do site compara o que se digitou com um nome: sem acento, maiúscula, hífen nem apóstrofo, e com uma
// nota para cada jeito de casar (igual, começo, começo de palavra, sigla, pedaço). Lógica pura.

export interface Termo {
  /** "Nature's Prophet" vira "natures prophet". */
  normal: string;
  /** Sem espaço: "naturesprophet" ("antimage" acha "Anti-Mage"). */
  compacto: string;
  palavras: readonly string[];
  /** A primeira letra de cada palavra: "qop" de "Queen of Pain". */
  sigla: string;
}

// Letra de outro alfabeto fica (nick em cirílico também se compara); só o acento e a pontuação saem.
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function termo(texto: string): Termo {
  const normal = normalizar(texto);
  const palavras = normal ? normal.split(" ") : [];
  return { normal, compacto: palavras.join(""), palavras, sigla: palavras.map((p) => p[0]).join("") };
}

// Em ordem decrescente, na ordem em que `nivel` confere: a primeira que casa é a maior.
export const NIVEL = {
  igual: 100,
  igualCompacto: 95,
  // Duas ou três letras costumam ser sigla: "dr" é Drow Ranger antes de ser o começo de Dragon Knight.
  sigla: 85,
  comeco: 80,
  comecoCompacto: 75,
  comecoDePalavra: 65,
  pedaco: 40,
} as const;

export interface OpcoesNivel {
  /** A sigla do nome conta ("dr" acha "Drow Ranger"). */
  sigla?: boolean;
  /** Pedaço do meio só a partir deste tamanho: com duas letras, quase todo nome teria. */
  pedacoMinimo?: number;
}

/** A nota de `alvo` para a consulta, ou 0 quando não casa. */
export function nivel(consulta: Termo, alvo: Termo, { sigla = false, pedacoMinimo = 2 }: OpcoesNivel = {}): number {
  if (!consulta.compacto || !alvo.compacto) return 0;
  if (alvo.normal === consulta.normal) return NIVEL.igual;
  if (alvo.compacto === consulta.compacto) return NIVEL.igualCompacto;
  if (sigla && consulta.compacto.length >= 2 && alvo.sigla === consulta.compacto) return NIVEL.sigla;
  if (alvo.normal.startsWith(consulta.normal)) return NIVEL.comeco;
  if (alvo.compacto.startsWith(consulta.compacto)) return NIVEL.comecoCompacto;
  if (alvo.palavras.some((p) => p.startsWith(consulta.compacto))) return NIVEL.comecoDePalavra;
  if (consulta.compacto.length >= pedacoMinimo && alvo.compacto.includes(consulta.compacto)) return NIVEL.pedaco;
  return 0;
}
