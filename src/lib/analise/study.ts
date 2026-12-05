// Study: cada erro do Relatório ligado a um replay de alto nível.
// Módulo puro: sem rede, sem banco, sem React. Testado em study.test.ts.
//
// DEPENDE da Fatia 2 aplicada: `momentoAlvo` vive em
// @/lib/dota/timeline/replay-links (o deep link da página dedicada
// /partida/historico/<id>/replay?t=&heroi=). A posição 1–5 e a função vêm
// de ./resumo (posicaoDe/funcaoDe — a mesma regra do Relatório).
//
// O que este módulo NÃO faz: buscar partidas (isso é do curador,
// scripts/study/curar.roteiro.ts) e ler o banco (isso é do
// study-server.ts). Aqui só vivem as decisões, para poderem ser testadas
// sem rede: qual candidato serve, em que minuto abrir, e o que invalida
// um candidato vindo da OpenDota.

import { momentoAlvo } from "@/lib/dota/timeline/replay-links";
import { funcaoDe, jogadoresOrdenados, posicaoDe } from "./resumo";
import type { Constatacao } from "./relatorio/tipos";

/** O segundo em que o viewer abre quando o erro não tem segundo nenhum: o minuto 10. */
export const MINUTO_SEM_SEGUNDO = 600;
/** A duração mínima de uma partida curada (20 min): abaixo disso, em geral é abandono. */
export const MIN_DURACAO_S = 1200;
/** A partida precisa ter terminado há pelo menos 1 h: o STRATZ só analisa depois disso (e a OpenDota também demora a liberar o parse). */
export const IDADE_MINIMA_MS = 60 * 60_000;
/** rank_tier 80 = Immortal (a Valve numera 80+ como Immortal; 70–77 é Divine). */
export const RANK_IMORTAL = 80;

export type StudyNivel = "completo" | "basico";
export type StudyFonte = "opendota_public" | "pro";

/** Um replay curado, como está em study_replays (só os campos que a escolha usa). */
export interface StudyCandidato {
  dotaMatchId: number;
  heroId: number;
  position: number;
  funcao: "core" | "suporte";
  patch: number;
  nivel: StudyNivel;
  fonte: StudyFonte;
  venceu: boolean;
  gpm: number | null;
  duracaoS: number;
  /** O índice do jogador no placar (ordem dos slots, 0–9): é o `heroi=` do deep link. */
  heroiIndex: number;
  curadoEm: string;
}

/** O link que vai para o Relatório: a partida Study + o instante + o herói em foco. */
export interface StudyLink {
  matchId: number;
  /** O segundo em que o viewer abre (o erro menos 20 s, com piso 0). */
  t: number;
  heroiIndex: number;
  nivel: StudyNivel;
  fonte: StudyFonte;
}

/** O mínimo de uma constatação que a escolha do instante precisa. */
export type ErroRef = Pick<Constatacao, "id" | "segundo" | "ouro" | "intensidade">;

const record = (v: unknown): Record<string, unknown> | null =>
  !!v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * O instante em que o viewer abre para um erro: 20 s antes do segundo do
 * erro (momentoAlvo, da Fatia 2). Erro sem segundo (mediana/nota) usa o
 * segundo do erro mais caro do resumo — por isso `errosResumo` tem que vir
 * na ordem do resumo (ouro desc, que é a ordem de resumir()). Sem segundo
 * em erro nenhum, abre no minuto 10.
 */
export function instanteDoErro(erro: ErroRef, errosResumo: readonly ErroRef[]): number {
  const segundo = erro.segundo ?? errosResumo.find((e) => e.segundo !== null)?.segundo ?? MINUTO_SEM_SEGUNDO;
  return momentoAlvo(segundo);
}

function ordemPatch(a: StudyCandidato, b: StudyCandidato, patchAtual: number | null): number {
  if (patchAtual === null) return 0;
  const rank = (p: number): number => (p === patchAtual ? 0 : p > patchAtual ? 1 : 2);
  return rank(a.patch) - rank(b.patch);
}

/**
 * O melhor replay curado para um herói numa posição. Mesmo herói + mesma
 * posição são obrigatórios; sem candidato, null (nunca um link genérico
 * para outro herói). Desempate, nesta ordem: nível completo antes de
 * básico, patch da partida do erro (depois patch mais novo, depois mais
 * velho), vitória do jogador do herói, GPM maior, curadoria mais recente.
 * Pro só entra com incluirPro=true — e quem chama rotula "Pro" na UI.
 */
export function escolherStudy(
  candidatos: readonly StudyCandidato[],
  heroId: number,
  position: number,
  opts: { patchAtual?: number | null; incluirPro?: boolean } = {},
): StudyCandidato | null {
  const patchAtual = opts.patchAtual ?? null;
  const listaFiltrada = candidatos.filter(
    (c) =>
      c.heroId === heroId &&
      c.position === position &&
      (opts.incluirPro === true || c.fonte !== "pro"),
  );
  if (listaFiltrada.length === 0) return null;
  return [...listaFiltrada].sort((a, b) => {
    const nivel = (a.nivel === "completo" ? 0 : 1) - (b.nivel === "completo" ? 0 : 1);
    if (nivel !== 0) return nivel;
    const patch = ordemPatch(a, b, patchAtual);
    if (patch !== 0) return patch;
    const vitoria = Number(b.venceu) - Number(a.venceu);
    if (vitoria !== 0) return vitoria;
    const gpm = (b.gpm ?? -1) - (a.gpm ?? -1);
    if (gpm !== 0) return gpm;
    return Date.parse(b.curadoEm) - Date.parse(a.curadoEm);
  })[0] ?? null;
}

/** O link do erro para o candidato, ou null sem candidato. */
export function linkDoErro(erro: ErroRef, candidato: StudyCandidato | null, errosResumo: readonly ErroRef[]): StudyLink | null {
  if (!candidato) return null;
  return {
    matchId: candidato.dotaMatchId,
    t: instanteDoErro(erro, errosResumo),
    heroiIndex: candidato.heroiIndex,
    nivel: candidato.nivel,
    fonte: candidato.fonte,
  };
}

/** Uma linha do feed /publicMatches, só com os campos que o filtro usa. */
export interface FeedLinha {
  match_id: unknown;
  start_time: unknown;
  duration: unknown;
  lobby_type: unknown;
  game_mode: unknown;
  radiant_team: unknown;
  dire_team: unknown;
}

function timeTemHeroi(time: unknown, heroId: number): boolean {
  return lista(time).some((h) => num(h) === heroId);
}

/**
 * O pré-filtro do feed: só passa partida ranqueada (lobby 7, modo 22) com
 * o herói num dos times, com pelo menos 20 min e terminada há pelo menos
 * 1 h. O feed NÃO prova o Immortal: o avg_rank_tier dele é 75 em todas as
 * linhas mesmo com min_rank=80 (sonda de 05/12/2026) — a prova é o
 * rank_tier do jogador no detalhe (validarCandidatoDetalhe).
 */
export function validarCandidatoFeed(linha: FeedLinha, heroId: number, agoraMs: number): boolean {
  const id = num(linha.match_id);
  const inicio = num(linha.start_time);
  const duracao = num(linha.duration);
  if (id === null || !Number.isSafeInteger(id) || id <= 0) return false;
  if (inicio === null || duracao === null) return false;
  if (num(linha.lobby_type) !== 7 || num(linha.game_mode) !== 22) return false;
  if (duracao < MIN_DURACAO_S) return false;
  if ((inicio + duracao) * 1000 > agoraMs - IDADE_MINIMA_MS) return false;
  return timeTemHeroi(linha.radiant_team, heroId) || timeTemHeroi(linha.dire_team, heroId);
}

/** Os dados de um candidato aprovado no detalhe, prontos para registrar. */
export interface CandidatoAprovado {
  dotaMatchId: number;
  heroId: number;
  position: number;
  funcao: "core" | "suporte";
  patch: number;
  venceu: boolean;
  gpm: number | null;
  duracaoS: number;
  heroiIndex: number;
  inicio: string;
  /** false quando a OpenDota ainda não analisou o replay (só com exigirParse=false). */
  analisada: boolean;
}

export type ValidacaoDetalhe =
  | { ok: true; dados: CandidatoAprovado }
  | { ok: false; motivo: string };

/**
 * O detalhe /matches/<id> serve como replay Study quando: é a partida
 * pedida, com os 10 jogadores, já analisada pela OpenDota (version
 * presente — sem ela, buildTimeline devolve null e não há mapa 2D),
 * ranqueada, com o herói jogado por alguém de rank_tier >= 80 (Immortal),
 * na posição pedida e com vitória. Jogador anônimo (rank_tier null) não
 * prova Immortal e reprova. Derrota reprova: o Study mostra como se joga
 * certo, não como se perde. Com exigirParse=false (só o curador usa), a
 * falta de parse não reprova: o retorno traz analisada=false e o curador
 * pede o parse e registra a partida como pendente, com os dados reais do
 * detalhe (rank, posição e GPM já existem antes do parse).
 */
export function validarCandidatoDetalhe(
  match: unknown,
  heroId: number,
  position: number,
  opts: { exigirParse?: boolean } = {},
): ValidacaoDetalhe {
  const exigirParse = opts.exigirParse ?? true;
  const m = record(match);
  if (!m) return { ok: false, motivo: "o detalhe não é um objeto" };
  const dotaMatchId = num(m.match_id);
  if (dotaMatchId === null) return { ok: false, motivo: "sem match_id" };
  const jogadores = jogadoresOrdenados(m);
  if (jogadores.length !== 10) return { ok: false, motivo: "a partida não tem os 10 jogadores" };
  const analisada = num(m.version) !== null;
  if (exigirParse && !analisada) return { ok: false, motivo: "a OpenDota ainda não analisou o replay" };
  if (num(m.lobby_type) !== 7 || num(m.game_mode) !== 22) return { ok: false, motivo: "não é partida ranqueada" };
  const patch = num(m.patch);
  if (patch === null) return { ok: false, motivo: "sem patch" };
  const index = jogadores.findIndex((p) => num(p.hero_id) === heroId);
  if (index < 0) return { ok: false, motivo: "o herói não está na partida" };
  const eu = jogadores[index] ?? {};
  const rank = num(eu.rank_tier);
  if (rank === null || rank < RANK_IMORTAL) return { ok: false, motivo: "o jogador do herói não é Immortal" };
  if (posicaoDe(jogadores, index) !== position) return { ok: false, motivo: "o herói não foi jogado nessa posição" };
  const radiantWin = m.radiant_win === true;
  const isRadiant = (num(eu.player_slot) ?? 0) < 128;
  const venceu = num(eu.win) === 1 ? true : num(eu.win) === 0 ? false : radiantWin === isRadiant;
  if (!venceu) return { ok: false, motivo: "o jogador do herói perdeu a partida" };
  const inicioS = num(m.start_time ?? eu.start_time);
  const duracaoS = num(m.duration ?? eu.duration);
  if (inicioS === null || duracaoS === null) return { ok: false, motivo: "sem início ou duração" };
  return {
    ok: true,
    dados: {
      dotaMatchId,
      heroId,
      position,
      funcao: funcaoDe(position),
      patch: Math.trunc(patch),
      venceu,
      gpm: num(eu.gold_per_min),
      duracaoS: Math.trunc(duracaoS),
      heroiIndex: index,
      inicio: new Date(inicioS * 1000).toISOString(),
      analisada,
    },
  };
}
