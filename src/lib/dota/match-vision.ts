// Parser de VISÃO: extrai wards (obs_log/sen_log) do raw_opendota e converte as coordenadas do mundo (x, y) em
// posição percentual sobre a imagem do minimapa do patch da partida.
//
// Sistema de coordenadas OpenDota: células de 128 unidades, com o centro do mapa em (128, 128). Y é invertido (no
// jogo cresce para cima; na imagem, para baixo).

import type { RawOD } from "@/lib/dota/match-stats";

/** O enquadramento de uma imagem do mapa: a célula na borda esquerda e de baixo e quantas células ela mostra. */
export interface MinimapFrame {
  min: number;
  span: number;
}

export interface MinimapImage extends MinimapFrame {
  src: string;
  /** Os portais medidos na arte, em células, para o ícone que o mapa pequeno precisa para ser visto. */
  portals: { x: number; y: number }[];
  /**
   * O retângulo da arte em unidades do mundo (só no 7.42, com a arte
   * Oldgrowth): quando existe, os marcadores usam a conta do mundo
   * (cellToWorld + worldToPct) em vez do enquadramento em células.
   */
  world?: { x0: number; y0: number; w: number; h: number };
}

// O desenho do mapa muda quando a Valve mexe nele: o 7.42 (patch 61 do OpenDota) mudou os portais. A do 7.42 sai
// dos arquivos do jogo (scripts/dota/extrair-minimapa.py) com o mapa inteiro, das células 56 a 200; a anterior é a
// detailed_740 do OpenDota, das células 64 a 191 (o gameCoordToUV deles). Cada uma com a sua conta.
// Imagem refeita ganha nome novo: o cache das imagens em /dota/ (public/_headers) guarda a antiga por até 8 dias.
const MINIMAPS: (MinimapImage & { fromPatch: number })[] = [
  {
    fromPatch: 61,
    src: "/dota/minimap/minimap-742-inteiro.jpg",
    min: 56,
    span: 144,
    // Os 2 portais, medidos nos saltos das partidas do 7.42 (ida e volta entre pontos fixos, depois de uns 4 s parado),
    // não na arte: as espirais da arte são a toca da Tormenta. O par perto dos cantos só aparece nas partidas do 7.41.
    portals: [
      { x: 104.6, y: 192.0 },
      { x: 148.8, y: 61.2 },
    ],
  },
  { fromPatch: 0, src: "/dota/minimap/minimap-740.jpg", min: 64, span: 127, portals: [] },
];

/** A imagem do minimapa do patch da partida, com o enquadramento dela; sem patch, a mais nova. */
export function minimapFor(patch: number | null): MinimapImage {
  const newest = MINIMAPS[0] as MinimapImage;
  const found = patch === null ? newest : MINIMAPS.find((m) => patch >= m.fromPatch) ?? newest;
  const { src, min, span, portals } = found;
  return { src, min, span, portals };
}

export function minimapSrc(patch: number | null): string {
  return minimapFor(patch).src;
}

/** O patch que o OpenDota grava em cada jogador (61 = 7.42); null quando não veio. */
export function patchOf(raw: RawOD | null | undefined): number | null {
  const patch = raw?.patch;
  return typeof patch === "number" && Number.isFinite(patch) ? patch : null;
}

export interface Ward {
  /** Posição percentual (0..100) sobre o minimapa. */
  leftPct: number;
  topPct: number;
  /** true = observadora (visão); false = sentinela (anti-visão). */
  isObs: boolean;
  team: "radiant" | "dire";
  heroName: string;
  heroIcon: string | null;
  /** Minuto em que foi plantada. */
  placedMin: number;
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, v));
}

/** Célula do mundo → posição % na imagem do mapa com aquele enquadramento (Y invertido). Serve a wards, mapa de
 *  calor e linha do tempo. */
export function gameCoordToPct(x: number, y: number, frame: MinimapFrame): { leftPct: number; topPct: number } {
  return {
    leftPct: clampPct(((x - frame.min) / frame.span) * 100),
    topPct: clampPct(((frame.min + frame.span - y) / frame.span) * 100),
  };
}

function readLog(
  frame: MinimapFrame,
  raw: RawOD,
  key: "obs_log" | "sen_log",
  isObs: boolean,
  team: "radiant" | "dire",
  heroName: string,
  heroIcon: string | null
): Ward[] {
  const log = raw[key];
  if (!Array.isArray(log)) return [];
  const out: Ward[] = [];
  for (const e of log) {
    const entry = e as { x?: unknown; y?: unknown; time?: unknown };
    if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
    const { leftPct, topPct } = gameCoordToPct(entry.x, entry.y, frame);
    out.push({
      leftPct,
      topPct,
      isObs,
      team,
      heroName,
      heroIcon,
      placedMin: typeof entry.time === "number" ? Math.round(entry.time / 60) : 0,
    });
  }
  return out;
}

/** Todos os wards de um jogador (observadoras + sentinelas), na imagem do mapa do patch da partida. */
export function parsePlayerWards(
  raw: RawOD,
  team: "radiant" | "dire",
  heroName: string,
  heroIcon: string | null
): Ward[] {
  const frame = minimapFor(patchOf(raw));
  return [
    ...readLog(frame, raw, "obs_log", true, team, heroName, heroIcon),
    ...readLog(frame, raw, "sen_log", false, team, heroName, heroIcon),
  ];
}
