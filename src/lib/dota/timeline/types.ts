// Os tipos da linha do tempo da partida. Tudo é serializável: o servidor monta a partir do JSON do OpenDota e o
// navegador calcula o instante do cursor com as funções puras de instant.ts.

import type { MinimapImage } from "@/lib/dota/match-vision";
import type { ReplayPlayer } from "./replay";

export type Team = "radiant" | "dire";

/** Célula do OpenDota (64 a 192 em cada eixo): a mesma régua das wards e das mortes nas lutas. */
export interface MapPoint {
  x: number;
  y: number;
}

/** As séries por minuto que a análise do replay traz para cada jogador. */
export type SeriesKey = "networth" | "gold" | "xp" | "lh" | "damage" | "healing";

/**
 * As subpáginas do gráfico: uma série por jogador, a vantagem do time (ouro e XP juntos) e, com a reprodução do
 * STRATZ, o nível de cada herói e a chance de vitória. O XP por jogador saiu: quem joga não sabe quanto cada nível pede.
 */
export type MetricId = Exclude<SeriesKey, "xp"> | "advantage" | "level" | "chance";

export interface TimelinePlayer {
  /** 0 a 4 são os Iluminados e 5 a 9 os Temidos, na ordem do placar. */
  index: number;
  team: Team;
  heroId: number;
  heroName: string;
  /** Ícone quadrado do herói (o do minimapa). */
  heroIcon: string | null;
  /** Retrato largo do herói. */
  heroPortrait: string | null;
  name: string;
  /** A cor da linha do jogador (a mesma do gráfico de hoje). */
  color: string;
  /** O adversário direto da rota: o inimigo da mesma rota com mais patrimônio aos 10 minutos. */
  laneOpponent: number | null;
  /** Posição 1–5 (a de posicaoDe); null sem dado. */
  position: number | null;
  /** core (1–3) ou suporte (4–5); null sem posição. */
  role: "core" | "suporte" | null;
}

export type KillerKind = "hero" | "tower" | "creep" | "neutral" | "roshan" | "other";

/** Uma morte como parada no box: quanto ela custou em ouro e em tempo fora. */
export interface DeathStop {
  t: number;
  victim: number;
  /** O herói que deu o último golpe; null quando foi torre, criatura ou neutro. */
  killer: number | null;
  killerKind: KillerKind;
  /** Segundos fora até renascer (ou até o fim da partida). null quando o OpenDota não manda. */
  timeDead: number | null;
  goldLost: number | null;
  /** O ouro que a morte deu ao inimigo. */
  goldFed: number | null;
  /** O farm que deixou de fazer morto: o tempo fora vezes o ritmo de ouro dele nos minutos antes. */
  missedFarm: number | null;
  /** Ouro perdido + ouro entregue + farm perdido. */
  price: number | null;
  /** Onde morreu, quando a morte foi dentro de uma luta. */
  pos: MapPoint | null;
}

export interface WardLife {
  owner: number;
  team: Team;
  isObs: boolean;
  pos: MapPoint;
  placed: number;
  /** Quando saiu do mapa (expirou ou foi destruída). */
  left: number;
  /** Quem destruiu; null quando expirou. */
  killedBy: number | null;
}

export type BuildingKind = "tower" | "barracks" | "fort";
export type Lane = "top" | "mid" | "bot";

export interface BuildingLife {
  /** Único no mapa ("radiant_tower4" e "radiant_tower4_2"). */
  id: string;
  /** O nome do prédio no OpenDota, sem o time ("tower4"): as duas T4 dividem o mesmo. */
  key: string;
  team: Team;
  kind: BuildingKind;
  /** 1 a 4 nas torres. */
  tier: number | null;
  lane: Lane | null;
  /** Barraca de corpo a corpo ou de longo alcance. */
  melee: boolean | null;
  pos: MapPoint;
  diedAt: number | null;
}

export interface FightDeath {
  victim: number;
  t: number;
  pos: MapPoint;
}

export interface FightView {
  start: number;
  end: number;
  deaths: FightDeath[];
  radiantDeaths: number;
  direDeaths: number;
  /** Ouro ganho na luta pelos Iluminados menos o dos Temidos. */
  goldSwing: number;
  center: MapPoint | null;
}

export type ObjectiveKind = "building" | "roshan" | "aegis" | "tormentor" | "firstblood";

export interface ObjectiveMark {
  t: number;
  kind: ObjectiveKind;
  /** O time que fez (derrubou, matou o Roshan, pegou a Aegis). */
  team: Team | null;
  player: number | null;
  buildingId: string | null;
}

export type RuneKind =
  | "doubleDamage"
  | "haste"
  | "illusion"
  | "invisibility"
  | "regeneration"
  | "bounty"
  | "arcane"
  | "water"
  | "wisdom"
  | "shield"
  | "other";

export interface RuneMark {
  t: number;
  player: number;
  rune: RuneKind;
}

export interface ItemMark {
  t: number;
  player: number;
  item: string;
  /** A família do item: o nível novo do Dagon e a bota nova substituem os de antes no inventário do instante. */
  family: string;
  dname: string;
  img: string | null;
  cost: number;
  /** Quando saiu do inventário (virou parte de um item maior); null quando ficou até o fim. */
  until: number | null;
}

/** A reprodução do STRATZ junto da linha do tempo, que o navegador busca quando a aba Gráficos abre. */
export interface ReplayData {
  /** A de cada jogador da linha do tempo (pelo herói); null quando o herói não veio. */
  players: (ReplayPlayer | null)[];
  /** Todos com posição: os heróis andam no mapa. */
  positions: boolean;
  /** Todos com o segundo de cada nível: a subpágina Nível. */
  levels: boolean;
  /** A chance de vitória dos Iluminados por minuto (0 a 1); null sem o dado. */
  winRates: number[] | null;
  /** De onde veio a reprodução: o STRATZ (com o crédito dele) ou o .detl do 3D. */
  source?: "stratz" | "detl";
}

export interface TimelineData {
  matchId: string;
  durationSec: number;
  /** Quantos pontos por minuto as séries têm (o minuto 0 conta). */
  minutes: number;
  players: TimelinePlayer[];
  /** Por série: um vetor por jogador, um valor por minuto. */
  series: Partial<Record<SeriesKey, number[][]>>;
  advantage: { gold: number[]; xp: number[]; networth: number[] | null };
  /** As subpáginas com dado, na ordem dos botões. */
  metrics: MetricId[];
  deaths: DeathStop[];
  /** Os abates de cada jogador (segundo de cada um). */
  kills: number[][];
  /** As assistências de cada jogador; null quando a partida não registra o segundo. */
  assists: (number[] | null)[];
  buybacks: { t: number; player: number }[];
  runes: RuneMark[];
  /** Compras que contam (itens caros e botas), na ordem do tempo. */
  purchases: ItemMark[];
  neutrals: ItemMark[];
  wards: WardLife[];
  buildings: BuildingLife[];
  objectives: ObjectiveMark[];
  fights: FightView[];
  /** A regra das tocas do Roshan vale para este patch (medida no 7.42). */
  roshanPits: boolean;
  /** A imagem do minimapa do patch da partida, com o enquadramento dela e os portais. */
  minimap: MinimapImage;
  /** As mortes vêm do registro completo; sem ele, só as mortes para heróis aparecem. */
  deathsComplete: boolean;
  /** A reprodução do STRATZ, que só existe no navegador depois que a aba busca (a partida com a galera). */
  replay?: ReplayData | null;
}
