// PROTÓTIPO, direção A: os metais da escada de raridade e a gravura gerada por código (guilhochê e
// esmalte em células), sempre da mesma semente.

import type { Raridade } from "../amostra";
import { aleatorio, r2 } from "../semente";

export type Metal = "ferro" | "bronze" | "prata" | "ouro" | "obsidiana";

interface Liga {
  /** Faixas do polido na diagonal: o claro e o escuro alternados dão o volume do metal. */
  faixas: [number, string][];
  aresta: string;
  luz: string;
  sombra: string;
}

export const LIGA: Record<Metal, Liga> = {
  ferro: { faixas: [[0, "#2d3035"], [0.2, "#5d6168"], [0.4, "#8f9399"], [0.52, "#6c7077"], [0.68, "#9a9ea5"], [0.84, "#4f535a"], [1, "#2a2d31"]], aresta: "#a7abb2", luz: "#d9dce1", sombra: "#17191c" },
  bronze: { faixas: [[0, "#3b2210"], [0.2, "#7a4a22"], [0.38, "#c98d52"], [0.5, "#f3cc95"], [0.6, "#b0793f"], [0.8, "#6e421d"], [1, "#3b2210"]], aresta: "#e0a96a", luz: "#f6dcb4", sombra: "#24130a" },
  prata: { faixas: [[0, "#4a5058"], [0.18, "#9aa1aa"], [0.36, "#e6e9ee"], [0.48, "#ffffff"], [0.6, "#b8bec6"], [0.78, "#6d737c"], [1, "#3e434a"]], aresta: "#f1f3f6", luz: "#ffffff", sombra: "#22262b" },
  ouro: { faixas: [[0, "#4a3a1c"], [0.18, "#94763f"], [0.36, "#e3cf9e"], [0.48, "#fff4d8"], [0.6, "#c8aa6e"], [0.8, "#7b6232"], [1, "#3f3118"]], aresta: "#f0e6cf", luz: "#fff6df", sombra: "#211a0c" },
  obsidiana: { faixas: [[0, "#050608"], [0.24, "#1d2129"], [0.4, "#454b5a"], [0.5, "#0b0c0f"], [0.7, "#262a33"], [1, "#050608"]], aresta: "#e3cf9e", luz: "#c9cdd4", sombra: "#000000" },
};

export const METAL_DA_RARIDADE: Record<Raridade, Metal> = {
  comum: "ferro",
  raro: "bronze",
  epico: "prata",
  lendario: "ouro",
  imortal: "obsidiana",
};

/** Linhas de guilhochê: ondas paralelas com fase que anda de uma linha para a outra (padrão de cédula). */
export function ondas(w: number, h: number, linhas: number, semente: number, amp = 0.32): string {
  const rnd = aleatorio(semente);
  const f1 = (2 * Math.PI) / (w * (0.18 + rnd() * 0.08));
  const f2 = (2 * Math.PI) / (w * (0.55 + rnd() * 0.2));
  const fase = 0.35 + rnd() * 0.3;
  const passo = h / linhas;
  let d = "";
  for (let k = -2; k < linhas + 2; k++) {
    const y0 = (k + 0.5) * passo;
    for (let x = 0; x <= w; x += Math.max(1, w / 140)) {
      const y = y0 + passo * amp * (Math.sin(x * f1 + k * fase) * 1.6 + Math.sin(x * f2 - k * fase * 0.7));
      d += `${x === 0 ? "M" : "L"}${r2(x)} ${r2(y)}`;
    }
  }
  return d;
}

/** Roseta de guilhochê: círculos lobulados sobrepostos, cada um girado um pouco (moiré de relojoaria). */
export function roseta(cx: number, cy: number, raio: number, voltas = 22, lobos = 9): string {
  let d = "";
  for (let k = 0; k < voltas; k++) {
    const giro = (k / voltas) * ((2 * Math.PI) / lobos);
    for (let i = 0; i <= 240; i++) {
      const t = (i / 240) * 2 * Math.PI;
      const r = raio * (0.8 + 0.2 * Math.sin(lobos * t + giro * lobos));
      d += `${i === 0 ? "M" : "L"}${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))}`;
    }
  }
  return d;
}

/** Raios de moeda: traços finos do centro para a borda. */
export function raios(cx: number, cy: number, r0: number, r1: number, n: number): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    d += `M${r2(cx + r0 * Math.cos(a))} ${r2(cy + r0 * Math.sin(a))}L${r2(cx + r1 * Math.cos(a))} ${r2(cy + r1 * Math.sin(a))}`;
  }
  return d;
}

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Esmalte em células (cloisonné): cada célula é um vidro vermelho mais claro no meio e mais fundo na borda,
 * separada das vizinhas por um filete de ouro. Pintado pixel a pixel uma vez, com pontilhado abaixo de 1/255
 * para o degradê escuro não formar faixas.
 */
export function pintarEsmalte(ctx: CanvasRenderingContext2D, w: number, h: number, semente: number, celula: number) {
  const rnd = aleatorio(semente);
  const cols = Math.max(2, Math.round(w / celula)) + 2;
  const rows = Math.max(2, Math.round(h / celula)) + 2;
  const cw = w / (cols - 2);
  const ch = h / (rows - 2);
  const px: number[] = [];
  const py: number[] = [];
  const tom: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      px.push((i - 1 + 0.15 + rnd() * 0.7) * cw);
      py.push((j - 1 + 0.15 + rnd() * 0.7) * ch);
      tom.push(rnd());
    }
  const img = ctx.createImageData(w, h);
  const filete = Math.max(1.6, celula * 0.05);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ci = Math.floor(x / cw) + 1;
      const cj = Math.floor(y / ch) + 1;
      let d1 = 1e9;
      let d2 = 1e9;
      let k1 = 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
          const k = j * cols + i;
          const dd = Math.hypot(x - px[k]!, y - py[k]!);
          if (dd < d1) {
            d2 = d1;
            d1 = dd;
            k1 = k;
          } else if (dd < d2) d2 = dd;
        }
      const borda = d2 - d1;
      const fundo = Math.min(1, d1 / (celula * 0.62));
      const t = tom[k1]!;
      // Vidro: claro no meio da célula, fundo perto do filete; cada célula com o seu tom de vermelho.
      const claro = 1 - Math.pow(fundo, 1.4);
      let r = 52 + 104 * claro + 34 * t;
      let g = 6 + 22 * claro * claro + 8 * t;
      let b = 8 + 18 * claro * claro;
      const ouro = suave(filete + 0.9, filete - 0.6, borda);
      const luzOuro = 0.75 + 0.25 * Math.sin((x + y) * 0.02 + t * 6);
      r = r * (1 - ouro) + 214 * luzOuro * ouro;
      g = g * (1 - ouro) + 178 * luzOuro * ouro;
      b = b * (1 - ouro) + 110 * luzOuro * ouro;
      const p = (y * w + x) * 4;
      const pont = (((x * 7 + y * 13) % 16) / 16 - 0.5) * 0.9;
      img.data[p] = Math.min(255, r + pont);
      img.data[p + 1] = Math.min(255, g + pont);
      img.data[p + 2] = Math.min(255, b + pont);
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
