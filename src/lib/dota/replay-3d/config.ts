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

// Calibrated D2Edge backdrop for 7.42a-v2, not the 2D minimap's crop.
export function backdrop3D(patch: string): Backdrop | null {
  if (patch !== "7.42a") return null;
  const root = `${REPLAY_ASSETS}/maps/7.42a-v2`;
  return {
    id: patch, src: `${REPLAY_ASSETS}/maps/7.42/map.webp`,
    x0: -9990, y0: 10127 - 4096 * 5.1015, w: 4096 * 4.878, h: 4096 * 5.1015,
    attribution: "Mapa e modelos © Valve. Imagem do mapa: Oldgrowth. Visualizador: D2Edge (MIT).",
    hd: { src: `${root}/hd4096.webp`, tiles: `${root}/t/`, relief: `${root}/r4/3d/` },
  };
}
