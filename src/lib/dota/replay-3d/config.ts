// O 3D vale para qualquer partida com replay (.detl no bucket): a fonte da
// verdade é o arquivo no bucket, não uma lista manual por partida. O
// interruptor global continua sendo REPLAY_3D_ASSETS_APPROVED=1 (ver
// asset-policy.ts); sem o .detl da partida, o viewer volta ao 2D sozinho.
export const REPLAY_ASSETS = "/replay-3d-assets";
export function replay3DEnabled(id: string): boolean {
  return /^[1-9]\d{5,14}$/.test(id);
}

export interface Backdrop {
  id: string;
  src: string;
  x0: number;
  y0: number;
  w: number;
  h: number;
  attribution: string;
  hd: { src: string; tiles: string; relief: string };
}

// Calibrated D2Edge backdrops, not the 2D minimap's crop. 7.41 and 7.42a share the
// same world rectangle (verified: the 7.41 Oldgrowth render aligns with the 7.42
// calibration to <1 px); only the art differs — 7.42 moved Twin Gates, towers,
// the mid river and the Dire fountain. Each patch gets its own art directory.
const BACKDROP_CAL = { x0: -9990, y0: 10127 - 4096 * 5.1015, w: 4096 * 4.878, h: 4096 * 5.1015 };
const BACKDROP_ATTRIBUTION = "Mapa e modelos © Valve. Imagem do mapa: Oldgrowth. Visualizador: D2Edge (MIT).";
export function backdrop3D(patch: string): Backdrop | null {
  const dir = patch === "7.42a" ? { map: "7.42", hd: "7.42a-v2" } : patch === "7.41" ? { map: "7.41", hd: "7.41f-v2" } : null;
  if (!dir) return null;
  const root = `${REPLAY_ASSETS}/maps/${dir.hd}`;
  return {
    id: patch, src: `${REPLAY_ASSETS}/maps/${dir.map}/map.webp`,
    ...BACKDROP_CAL, attribution: BACKDROP_ATTRIBUTION,
    hd: { src: `${root}/hd4096.webp`, tiles: `${root}/t/`, relief: `${root}/r4/3d/` },
  };
}
