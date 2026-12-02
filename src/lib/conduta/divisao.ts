// Balanceamento da liga (spec, "Balanceamento"): das divisões possíveis dos jogadores em dois times (126 para 10),
// a de menor diferença de força, com a party inteira, as 5 funções cobertas e os dois mais fortes em lados opostos
// sempre que der. A partida é formada no banco (liga_melhor_divisao, migration 241) com esta mesma regra; aqui ela
// calcula a chance de vitória da tela e é a que os testes cobrem. Mudou uma, muda a outra.

import { seedMmrFromRankTier } from "@/lib/mmr";

export const FUNCOES = ["safelane", "midlane", "offlane", "support", "support_dedicated"] as const;

export interface JogadorFila {
  entryId: string;
  userId: string;
  roles: readonly string[];
  forca: number;
  /** Grupo do jogador (party) ou a própria entrada: a unidade nunca se divide. */
  unidade: string;
}

export interface Atribuicao {
  userId: string;
  entryId: string;
  team: "radiant" | "dire";
  role: string;
}

export interface Divisao {
  radiant: Atribuicao[];
  dire: Atribuicao[];
  somaRadiant: number;
  somaDire: number;
  diferenca: number;
  maisFortesSeparados: boolean;
  /** Bit i ligado = o i-ésimo da fila nos Iluminados. */
  mascara: number;
}

const ESCALA_ELO = 400;
const FORCA_SEM_NADA = 1000;

function bitsLigados(m: number): number {
  let n = 0;
  for (let x = m; x > 0; x >>= 1) n += x & 1;
  return n;
}

/** As divisões de n jogadores em dois times iguais, com o primeiro da fila sempre do mesmo lado (sem o espelho). */
export function divisoesPossiveis(n: number): number[] {
  if (n <= 0 || n % 2 !== 0 || n > 20) return [];
  const out: number[] = [];
  for (let m = 1; m < 1 << n; m += 2) if (bitsLigados(m) === n / 2) out.push(m);
  return out;
}

/** Mesma busca da _match_roles_bt do banco: cada um, na ordem, pega a primeira função livre que escolheu. */
export function atribuirFuncoes(
  membros: readonly { userId: string; entryId: string; roles: readonly string[] }[],
  funcoes: readonly string[],
  time: "radiant" | "dire"
): Atribuicao[] | null {
  if (membros.length === 0) return [];
  const [primeiro, ...resto] = membros;
  for (const funcao of funcoes) {
    if (!primeiro!.roles.includes(funcao)) continue;
    const demais = atribuirFuncoes(resto, funcoes.filter((f) => f !== funcao), time);
    if (demais) return [{ userId: primeiro!.userId, entryId: primeiro!.entryId, team: time, role: funcao }, ...demais];
  }
  return null;
}

function unidadesInteiras(jogadores: JogadorFila[], mascara: number): boolean {
  const lado = new Map<string, boolean>();
  for (let i = 0; i < jogadores.length; i++) {
    const radiant = (mascara & (1 << i)) !== 0;
    const unidade = jogadores[i]!.unidade;
    if (lado.has(unidade) && lado.get(unidade) !== radiant) return false;
    lado.set(unidade, radiant);
  }
  return true;
}

/** Os dois mais fortes pela ordem da fila no empate. */
function doisMaisFortes(jogadores: JogadorFila[]): [number, number] {
  const ordem = jogadores.map((j, i) => ({ f: j.forca, i })).sort((a, b) => b.f - a.f || a.i - b.i);
  return [ordem[0]!.i, ordem[1]!.i];
}

interface Candidata {
  mascara: number;
  somaRadiant: number;
  somaDire: number;
  diferenca: number;
  separados: boolean;
}

function candidatas(jogadores: JogadorFila[]): Candidata[] {
  const total = jogadores.reduce((s, j) => s + j.forca, 0);
  const [p, s] = doisMaisFortes(jogadores);
  const out: Candidata[] = [];
  for (const mascara of divisoesPossiveis(jogadores.length)) {
    if (!unidadesInteiras(jogadores, mascara)) continue;
    const somaRadiant = jogadores.reduce((acc, j, i) => ((mascara & (1 << i)) !== 0 ? acc + j.forca : acc), 0);
    const separados = ((mascara >> p) & 1) !== ((mascara >> s) & 1);
    out.push({ mascara, somaRadiant, somaDire: total - somaRadiant, diferenca: Math.abs(2 * somaRadiant - total), separados });
  }
  // Separar os dois mais fortes vem antes da diferença; o empate fica com a menor máscara (a ordem da fila).
  return out.sort((a, b) => Number(b.separados) - Number(a.separados) || a.diferenca - b.diferenca || a.mascara - b.mascara);
}

export function melhorDivisao(jogadores: JogadorFila[]): Divisao | null {
  if (divisoesPossiveis(jogadores.length).length === 0) return null;
  for (const c of candidatas(jogadores)) {
    const radiant = atribuirFuncoes(jogadores.filter((_, i) => (c.mascara & (1 << i)) !== 0), FUNCOES, "radiant");
    if (!radiant) continue;
    const dire = atribuirFuncoes(jogadores.filter((_, i) => (c.mascara & (1 << i)) === 0), FUNCOES, "dire");
    if (!dire) continue;
    return {
      radiant,
      dire,
      somaRadiant: c.somaRadiant,
      somaDire: c.somaDire,
      diferenca: c.diferenca,
      maisFortesSeparados: c.separados,
      mascara: c.mascara,
    };
  }
  return null;
}

/** Força pela medalha real da Valve (a semente de MMR do site); sem medalha legível, o MMR de fila. */
export function forcaDaMedalha(rankTier: number | null, mmrFila: number | null): number {
  return seedMmrFromRankTier(rankTier) ?? mmrFila ?? FORCA_SEM_NADA;
}

/** Chance de o time A vencer pela fórmula do Elo sobre a média de força de cada time. */
export function probabilidade(mediaA: number, mediaB: number): number {
  return 1 / (1 + 10 ** ((mediaB - mediaA) / ESCALA_ELO));
}

/** Em porcentagem inteira, somando 100; null quando falta um dos times. */
export function chanceDeVitoria(forcasA: number[], forcasB: number[]): { a: number; b: number } | null {
  if (forcasA.length === 0 || forcasB.length === 0) return null;
  const media = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const a = Math.round(probabilidade(media(forcasA), media(forcasB)) * 100);
  return { a, b: 100 - a };
}
