// O fundo do mapa 2D no padrão D2Edge: a arte Oldgrowth 7.42 e a conta que põe
// cada marcador no lugar certo dela. Puro e testado em backdrop-2d.test.ts.
//
// O que muda em relação ao mapa atual do site:
// - Hoje o InstantMinimap desenha sobre a arte do minimapa do jogo
//   (public/dota/minimap/minimap-742-inteiro.jpg, extraída do VPK, células
//   56–200) e posiciona os marcadores pelo enquadramento em células
//   (gameCoordToPct). O D2Edge desenha sobre o render top-down Oldgrowth
//   (web/public/maps/7.42/map.webp) e posiciona tudo em UNIDADES DO MUNDO,
//   com o retângulo calibrado por landmark fit e verificado nas 22 torres.
// - A ponte entre os dois mundos é cellToWorld: as sementes do repo
//   (src/lib/dota/timeline/map.ts, células 64–192) e as posições de wards,
//   mortes e lutas (células do OpenDota) viram unidades do mundo com
//   (célula − 128) × 128 — verificado EXATO nas 18 torres T1–T3 + 2 T4 +
//   2 tocas do Roshan do .detl da partida 9117037027 (static do decoder
//   vendorizado; ex.: torre1_top Radiant célula (78,142) → (-6400,1792)).
// - O arquivo da arte vai para public/dota/minimap/map-742-oldgrowth.webp
//   (cópia do map.webp que a Fatia 1 já traz; 1.818.186 B). O 2D não depende
//   da flag NEXT_PUBLIC_REPLAY_3D_MATCHES nem dos assets 3D.

export interface WorldRect {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

/** O render Oldgrowth 7.42 (4096 px), com o retângulo calibrado do D2Edge (web/src/lib/maps.ts). */
export const OLDGROWTH_742 = {
  id: "7.42",
  src: "/dota/minimap/map-742-oldgrowth.webp",
  x0: -9990,
  y0: 10127 - 4096 * 5.1015,
  w: 4096 * 4.878,
  h: 4096 * 5.1015,
  attribution:
    "Top-down 7.42 map render from sikleq/Oldgrowth (tables and scripts free to use). Dota 2 map art © Valve Corporation.",
} as const satisfies { id: string; src: string } & WorldRect & { attribution: string };

/** Célula do OpenDota (64–192, centro em 128) → unidades do mundo. Exato; ver o teste. */
export function cellToWorld(p: { x: number; y: number }): { x: number; y: number } {
  return { x: (p.x - 128) * 128, y: (p.y - 128) * 128 };
}

/** Unidades do mundo → posição % sobre a arte (Y invertido: no jogo cresce para cima, na imagem para baixo). */
export function worldToPct(w: { x: number; y: number }, rect: WorldRect = OLDGROWTH_742): { x: number; y: number } {
  return {
    x: ((w.x - rect.x0) / rect.w) * 100,
    y: ((rect.y0 + rect.h - w.y) / rect.h) * 100,
  };
}

/** Célula → % sobre a arte Oldgrowth, num passo só (o que o InstantMinimap usa quando há `world`). */
export function cellToOldgrowthPct(p: { x: number; y: number }): { x: number; y: number } {
  return worldToPct(cellToWorld(p));
}
