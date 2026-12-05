// Disable by default. An approved replay is keyed to its own immutable match ID.
export const REPLAY_ASSETS = "/replay-3d-assets";
export function replay3DEnabled(id: string, allow = process.env.NEXT_PUBLIC_REPLAY_3D_MATCHES || "") {
  return /^[1-9]\d{5,14}$/.test(id) && allow.split(",").some((match) => match.trim() === id);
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
