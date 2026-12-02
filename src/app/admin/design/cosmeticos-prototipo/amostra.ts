// PROTÓTIPO descartável (branch proto/cosmeticos-2): a mesma amostra de 10 itens e os mesmos jogadores
// nas três direções de arte, para comparar só a linguagem visual. Nada aqui lê ou grava no banco.

import type { ComponentType } from "react";

export type Direcao = "a" | "b" | "c";
export type Espaco = "anel" | "moldura" | "fumaca" | "selo" | "fundo" | "nome";
export type Raridade = "comum" | "raro" | "epico" | "lendario" | "imortal";
export type Contexto = "cartao" | "identidade" | "amigos" | "sala" | "placar" | "vitrine" | "escala";

export type ItemId =
  | "anel-comum"
  | "anel-imortal"
  | "moldura-raro"
  | "moldura-epico"
  | "fumaca-lendario"
  | "selo-raro"
  | "selo-imortal"
  | "fundo-epico"
  | "fundo-lendario"
  | "nome-lendario";

export interface ItemAmostra {
  id: ItemId;
  espaco: Espaco;
  raridade: Raridade;
  /** Exclusivo do Battlepass (origem), independente da raridade. */
  passe: boolean;
}

// Um ou dois por espaço, todas as raridades presentes e 3 exclusivos do Battlepass em raridades diferentes.
export const ITENS: ItemAmostra[] = [
  { id: "anel-comum", espaco: "anel", raridade: "comum", passe: false },
  { id: "anel-imortal", espaco: "anel", raridade: "imortal", passe: true },
  { id: "moldura-raro", espaco: "moldura", raridade: "raro", passe: false },
  { id: "moldura-epico", espaco: "moldura", raridade: "epico", passe: true },
  { id: "fumaca-lendario", espaco: "fumaca", raridade: "lendario", passe: false },
  { id: "selo-raro", espaco: "selo", raridade: "raro", passe: false },
  { id: "selo-imortal", espaco: "selo", raridade: "imortal", passe: false },
  { id: "fundo-epico", espaco: "fundo", raridade: "epico", passe: false },
  { id: "fundo-lendario", espaco: "fundo", raridade: "lendario", passe: true },
  { id: "nome-lendario", espaco: "nome", raridade: "lendario", passe: false },
];

export const ITEM = Object.fromEntries(ITENS.map((i) => [i.id, i])) as Record<ItemId, ItemAmostra>;

export const RARIDADES: Raridade[] = ["comum", "raro", "epico", "lendario", "imortal"];

export const ROTULO_RARIDADE: Record<Raridade, string> = {
  comum: "Comum",
  raro: "Raro",
  epico: "Épico",
  lendario: "Lendário",
  imortal: "Imortal",
};

export const ROTULO_ESPACO: Record<Espaco, string> = {
  anel: "Anel",
  moldura: "Moldura",
  fumaca: "Fumaça",
  selo: "Selo",
  fundo: "Fundo de perfil",
  nome: "Efeito no nome",
};

export interface Equipado {
  anel?: ItemId;
  moldura?: ItemId;
  fumaca?: ItemId;
  selo?: ItemId;
  fundo?: ItemId;
  nome?: ItemId;
}

export interface Jogador {
  id: string;
  nome: string;
  avatar: string;
  nivel: number;
  mmr: number;
  time: "radiant" | "dire";
  pos: number;
  equip: Equipado;
  /** Semente do terreno e das partículas de quem não tem fundo próprio. */
  semente: number;
  status: string;
  heroi: string;
  kda: [number, number, number];
  patrimonio: number;
  itens: string[];
}

const CDN = "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react";
const heroi = (slug: string) => `${CDN}/heroes/${slug}.png`;
export const imgItem = (slug: string) => `${CDN}/items/${slug}.png`;
export const imgHeroi = heroi;

// Nicks fictícios; o PPA aparece com a própria foto para ele se ver usando os itens.
export const JOGADORES: Jogador[] = [
  { id: "kaiser", nome: "Kaiser", avatar: heroi("juggernaut"), nivel: 22, mmr: 5480, time: "radiant", pos: 1, semente: 11, status: "Na sala: Treino da Liga", heroi: "phantom_assassin", kda: [11, 3, 7], patrimonio: 24150, itens: ["bfury", "black_king_bar", "desolator", "power_treads", "satanic", "basher"], equip: { moldura: "moldura-epico", selo: "selo-raro", fundo: "fundo-epico" } },
  { id: "ppa", nome: "PPA", avatar: "/loja/ppa-avatar-256.webp", nivel: 30, mmr: 7120, time: "radiant", pos: 2, semente: 7, status: "Na live", heroi: "tinker", kda: [14, 2, 12], patrimonio: 26880, itens: ["blink", "kaya_and_sange", "sheepstick", "travel_boots", "aghanims_shard", "ethereal_blade"], equip: { anel: "anel-imortal", selo: "selo-imortal", fundo: "fundo-lendario", nome: "nome-lendario", fumaca: "fumaca-lendario" } },
  { id: "brisa", nome: "Brisa", avatar: heroi("windrunner"), nivel: 17, mmr: 4920, time: "radiant", pos: 3, semente: 23, status: "Online", heroi: "mars", kda: [4, 6, 15], patrimonio: 15320, itens: ["blink", "black_king_bar", "phase_boots", "desolator", "", "magic_wand"], equip: { moldura: "moldura-raro", selo: "selo-raro" } },
  { id: "vulto", nome: "Vulto", avatar: heroi("riki"), nivel: 9, mmr: 4310, time: "radiant", pos: 4, semente: 31, status: "Em partida", heroi: "tusk", kda: [3, 7, 18], patrimonio: 9870, itens: ["blink", "tranquil_boots", "urn_of_shadows", "", "magic_wand", ""], equip: { anel: "anel-comum" } },
  { id: "totem", nome: "Totem", avatar: heroi("earthshaker"), nivel: 4, mmr: 3890, time: "radiant", pos: 5, semente: 41, status: "Visto há 2 h", heroi: "crystal_maiden", kda: [1, 9, 21], patrimonio: 7210, itens: ["glimmer_cape", "arcane_boots", "force_staff", "ward_dispenser", "", ""], equip: {} },
  { id: "corvo", nome: "Corvo", avatar: heroi("nevermore"), nivel: 20, mmr: 5310, time: "dire", pos: 1, semente: 53, status: "Na fila", heroi: "", kda: [0, 0, 0], patrimonio: 0, itens: [], equip: { anel: "anel-comum", fumaca: "fumaca-lendario" } },
  { id: "nyx", nome: "Nyx", avatar: heroi("nyx_assassin"), nivel: 26, mmr: 6040, time: "dire", pos: 2, semente: 67, status: "Online", heroi: "", kda: [0, 0, 0], patrimonio: 0, itens: [], equip: { moldura: "moldura-raro", selo: "selo-imortal" } },
  { id: "mirage", nome: "Mirage", avatar: heroi("templar_assassin"), nivel: 24, mmr: 5760, time: "dire", pos: 3, semente: 79, status: "Na sala: Treino da Liga", heroi: "", kda: [0, 0, 0], patrimonio: 0, itens: [], equip: { nome: "nome-lendario", fundo: "fundo-epico" } },
  { id: "lamina", nome: "Lâmina", avatar: heroi("bloodseeker"), nivel: 12, mmr: 4550, time: "dire", pos: 4, semente: 83, status: "Online", heroi: "", kda: [0, 0, 0], patrimonio: 0, itens: [], equip: { anel: "anel-comum" } },
  { id: "torrent", nome: "Torrent", avatar: heroi("kunkka"), nivel: 6, mmr: 4100, time: "dire", pos: 5, semente: 97, status: "Online", heroi: "", kda: [0, 0, 0], patrimonio: 0, itens: [], equip: { selo: "selo-raro" } },
];

export const JOGADOR = Object.fromEntries(JOGADORES.map((j) => [j.id, j])) as Record<string, Jogador>;
export const DONO = JOGADOR.ppa!;
export const AMIGOS = ["kaiser", "nyx", "mirage", "corvo", "brisa", "totem"].map((id) => JOGADOR[id]!);

/** O item que o jogador usa num espaço, já com o tipo. */
export function usa(j: Jogador, espaco: Espaco): ItemAmostra | null {
  const id = j.equip[espaco];
  return id ? ITEM[id] : null;
}

/** Todos os itens que o jogador usa. */
export function itensDe(j: Jogador): ItemAmostra[] {
  return (Object.values(j.equip) as (ItemId | undefined)[]).filter((id): id is ItemId => !!id).map((id) => ITEM[id]);
}

/** Item de avatar do jogador (anel tem prioridade sobre moldura quando há os dois). */
export function itemDeAvatar(j: Jogador): ItemAmostra | null {
  return usa(j, "anel") ?? usa(j, "moldura");
}

export interface PropsAvatar {
  jogador: Jogador;
  tamanho: number;
  contexto: Contexto;
  /** Força um item (vitrine e escala) no lugar do que o jogador usa. */
  item?: ItemAmostra | null;
}

export interface Kit {
  direcao: Direcao;
  nome: string;
  ideia: string;
  tecnica: string;
  escala: Record<Raridade, string>;
  passe: string;
  naSala: string;
  /** Contextos WebGL que a direção abre por tela (conferido pela medição). */
  webgl: number;
  /** Medição da captura (scripts/design/cosmeticos-prototipo.mjs), mediana de quatro rodadas: quadros por segundo em 1920x1080,
   *  em 3440x1440 e com a CPU 4x mais lenta, e o trabalho da página por quadro. */
  medido: { fps: string; fps3440: string; fpsLento: string; ms: string; avatares: number; data: string } | null;
  nomes: Record<ItemId, string>;
  Avatar: ComponentType<PropsAvatar>;
  Nome: ComponentType<{ jogador: Jogador; className?: string }>;
  Selo: ComponentType<{ item: ItemAmostra; tamanho: number }>;
  /** Fundo do cartão de perfil (fundo equipado + fumaça). */
  FundoCartao: ComponentType<{ jogador: Jogador; contexto: Contexto }>;
  /** O que o cosmético põe atrás da linha do jogador na sala, na lista de amigos e no placar. */
  FundoLinha: ComponentType<{ jogador: Jogador; contexto: Contexto }>;
  Previa: ComponentType<{ item: ItemAmostra }>;
  /** Amostra mínima de cada raridade para a escala do cabeçalho. */
  Escala: ComponentType<{ raridade: Raridade }>;
}
