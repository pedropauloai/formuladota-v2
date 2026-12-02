// PROTÓTIPO: gerador com semente fixa. A mesma semente desenha a mesma peça no servidor e no navegador,
// então a complexidade sai do código e nunca muda entre visitas.

/** Números de 0 a 1 que se repetem para a mesma semente (mulberry32). */
export function aleatorio(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, semente: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(semente, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruído de valor suave em (x, y), de 0 a 1. */
export function ruido(x: number, y: number, semente: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, semente);
  const b = hash2(xi + 1, yi, semente);
  const c = hash2(xi, yi + 1, semente);
  const d = hash2(xi + 1, yi + 1, semente);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Soma de oitavas do ruído (relevo com detalhe), de 0 a 1. */
export function fbm(x: number, y: number, semente: number, oitavas = 5): number {
  let v = 0;
  let amp = 0.5;
  let total = 0;
  let f = 1;
  for (let i = 0; i < oitavas; i++) {
    v += amp * ruido(x * f, y * f, semente + i * 131);
    total += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return v / total;
}

/** Arredonda para o SVG não carregar 15 casas decimais por ponto. */
export const r2 = (n: number) => Math.round(n * 100) / 100;
