// Os heróis na busca do site: nome, nome interno do arquivo do jogo, apelidos oficiais da Valve e os brasileiros.
// A sigla do doteiro ("am", "qop") vale quase tanto quanto o nome inteiro; começo, começo de palavra e pedaço do nome
// também acham, com nota menor. Lógica pura.

import { heroSlug } from "@/lib/dota/hero-meta/slug";
import { NIVEL, nivel, termo, type Termo } from "./texto";

export interface HeroiCatalogo {
  id: number;
  slug: string;
  name_en: string;
  image_full: string;
}

export interface ApelidosDoJogo {
  id: number;
  interno: string;
  apelidos: string[];
}

export interface HeroiBusca {
  id: number;
  nome: string;
  /** O endereço da ficha (/meta/<slug>). */
  slug: string;
  imagem: string;
}

export interface AchadoHeroi {
  heroi: HeroiBusca;
  /** O apelido que casou, quando foi por apelido: a linha mostra ao lado do nome. */
  apelido: string | null;
}

interface Apelido {
  texto: string;
  termo: Termo;
  /** "Ember" de Ember Spirit já está no nome: a linha não repete. */
  mostrar: boolean;
}

interface Entrada {
  heroi: HeroiBusca;
  nome: Termo;
  apelidos: Apelido[];
}

export interface IndiceHerois {
  entradas: readonly Entrada[];
}

// O apelido igual ao que se digitou perde só para o nome igual: no empate entre heróis ("es"), vale a ordem alfabética.
const APELIDO_IGUAL = 98;
// Começo ou pedaço de apelido vale menos que o mesmo casamento no nome: "sp" traz os Spirit antes de "spider".
const ABAIXO_DO_NOME = 20;

function apelidosDe(nome: Termo, textos: readonly string[]): Apelido[] {
  const vistos = new Set([nome.compacto]);
  const apelidos: Apelido[] = [];
  for (const bruto of textos) {
    const texto = bruto.replace(/_/g, " ").trim();
    const t = termo(texto);
    // O nome interno igual ao nome ("antimage") e o apelido repetido não ajudam a achar e só poluiriam a linha.
    if (!t.compacto || vistos.has(t.compacto)) continue;
    vistos.add(t.compacto);
    apelidos.push({ texto, termo: t, mostrar: !nome.compacto.includes(t.compacto) });
  }
  return apelidos;
}

export function indiceDeHerois(
  catalogo: readonly HeroiCatalogo[],
  oficiais: readonly ApelidosDoJogo[],
  br: Readonly<Record<number, readonly string[]>>,
): IndiceHerois {
  const doJogo = new Map(oficiais.map((h) => [h.id, h]));
  const entradas = catalogo.map((h): Entrada => {
    const jogo = doJogo.get(h.id);
    const nome = termo(h.name_en);
    return {
      heroi: { id: h.id, nome: h.name_en, slug: heroSlug(h.name_en), imagem: h.image_full },
      nome,
      apelidos: apelidosDe(nome, [jogo?.interno ?? h.slug, ...(jogo?.apelidos ?? []), ...(br[h.id] ?? [])]),
    };
  });
  entradas.sort((a, b) => a.heroi.nome.localeCompare(b.heroi.nome, "en"));
  return { entradas };
}

function notaDoApelido(consulta: Termo, apelido: Apelido): number {
  const n = nivel(consulta, apelido.termo, { pedacoMinimo: 3 });
  if (n === NIVEL.igual || n === NIVEL.igualCompacto) return APELIDO_IGUAL;
  return n > 0 ? n - ABAIXO_DO_NOME : 0;
}

/** Os heróis que casam com a consulta, do melhor para o pior; sem consulta, todos em ordem alfabética. */
export function buscarHerois(consulta: string, indice: IndiceHerois, limite = Infinity): AchadoHeroi[] {
  const q = termo(consulta);
  if (!q.compacto) return indice.entradas.slice(0, limite).map((e) => ({ heroi: e.heroi, apelido: null }));
  const achados: Array<AchadoHeroi & { nota: number }> = [];
  for (const entrada of indice.entradas) {
    let nota = nivel(q, entrada.nome, { sigla: true });
    let apelido: string | null = null;
    for (const a of entrada.apelidos) {
      const doApelido = notaDoApelido(q, a);
      if (doApelido > nota) {
        nota = doApelido;
        apelido = a.mostrar ? a.texto : null;
      }
    }
    if (nota > 0) achados.push({ heroi: entrada.heroi, apelido, nota });
  }
  // Estável: no empate fica a ordem alfabética do índice.
  achados.sort((a, b) => b.nota - a.nota);
  return achados.slice(0, limite).map(({ heroi, apelido }) => ({ heroi, apelido }));
}
