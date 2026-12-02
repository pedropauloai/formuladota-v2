// PROTÓTIPO, direção C: o terreno de cada item sai da semente. Relevo por ruído, curvas de nível por
// marching squares (ligadas em traços contínuos e suavizadas), sombreado do relevo e a rota com marcos.

import { aleatorio, fbm, r2 } from "../semente";

export interface Campo {
  w: number;
  h: number;
  gw: number;
  gh: number;
  v: Float32Array;
}

/** Relevo de 0 a 1 numa grade gw×gh que cobre w×h; `forma` soma um desenho ao ruído (planalto, cume). */
export function relevo(w: number, h: number, gw: number, gh: number, semente: number, escala: number, forma?: (x: number, y: number) => number): Campo {
  const v = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const x = (i / (gw - 1)) * w;
      const y = (j / (gh - 1)) * h;
      v[j * gw + i] = fbm(x / escala, y / escala, semente, 5) + (forma ? forma(x, y) : 0);
    }
  return { w, h, gw, gh, v };
}

// Para cada caso do marching squares, os pares de arestas cortadas (0 cima, 1 direita, 2 baixo, 3 esquerda).
const CASOS: number[][] = [[], [3, 2], [2, 1], [3, 1], [0, 1], [3, 0, 2, 1], [0, 2], [3, 0], [3, 0], [0, 2], [0, 1, 3, 2], [0, 1], [3, 1], [2, 1], [3, 2], []];

export interface Cadeia {
  p: [number, number][];
  fechado: boolean;
}

/** Curva de nível como caminho SVG: segmentos ligados em traços e suavizados pelo ponto médio. */
export function curva(c: Campo, nivel: number): string {
  return cadeias(c, nivel)
    .map((k) => suavizar(k.p, k.fechado))
    .join("");
}

/** Os traços contínuos de uma curva de nível (pontos em px do desenho). */
export function cadeias(c: Campo, nivel: number): Cadeia[] {
  const { gw, gh, v, w, h } = c;
  const sx = w / (gw - 1);
  const sy = h / (gh - 1);
  const pontos = new Map<string, [number, number]>();
  const ponto = (i1: number, j1: number, i2: number, j2: number) => {
    const k = `${i1},${j1},${i2},${j2}`;
    if (!pontos.has(k)) {
      const a = v[j1 * gw + i1]!;
      const b = v[j2 * gw + i2]!;
      const t = Math.abs(b - a) < 1e-9 ? 0.5 : (nivel - a) / (b - a);
      pontos.set(k, [(i1 + (i2 - i1) * t) * sx, (j1 + (j2 - j1) * t) * sy]);
    }
    return k;
  };
  const vizinhos = new Map<string, string[]>();
  const liga = (a: string, b: string) => {
    vizinhos.set(a, [...(vizinhos.get(a) ?? []), b]);
    vizinhos.set(b, [...(vizinhos.get(b) ?? []), a]);
  };
  for (let j = 0; j < gh - 1; j++)
    for (let i = 0; i < gw - 1; i++) {
      const q = (v[j * gw + i]! >= nivel ? 8 : 0) | (v[j * gw + i + 1]! >= nivel ? 4 : 0) | (v[(j + 1) * gw + i + 1]! >= nivel ? 2 : 0) | (v[(j + 1) * gw + i]! >= nivel ? 1 : 0);
      const arestas = [ponto(i, j, i + 1, j), ponto(i + 1, j, i + 1, j + 1), ponto(i, j + 1, i + 1, j + 1), ponto(i, j, i, j + 1)];
      const caso = CASOS[q]!;
      for (let k = 0; k < caso.length; k += 2) liga(arestas[caso[k]!]!, arestas[caso[k + 1]!]!);
    }
  const usados = new Set<string>();
  const saida: Cadeia[] = [];
  const inicios = [...vizinhos.keys()].sort((a, b) => (vizinhos.get(a)!.length === 1 ? -1 : 0) - (vizinhos.get(b)!.length === 1 ? -1 : 0));
  for (const inicio of inicios) {
    if (usados.has(inicio)) continue;
    const cadeia: [number, number][] = [];
    let atual: string | undefined = inicio;
    let ultimo = inicio;
    while (atual && !usados.has(atual)) {
      usados.add(atual);
      ultimo = atual;
      cadeia.push(pontos.get(atual)!);
      atual = vizinhos.get(atual)!.find((n) => !usados.has(n));
    }
    if (cadeia.length < 3) continue;
    saida.push({ p: cadeia, fechado: vizinhos.get(ultimo)!.includes(inicio) });
  }
  return saida;
}

export function suavizar(p: [number, number][], fechado: boolean): string {
  const m = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const [x0, y0] = fechado ? m(p.at(-1)!, p[0]!) : p[0]!;
  let d = `M${r2(x0)} ${r2(y0)}`;
  const n = fechado ? p.length : p.length - 1;
  for (let i = fechado ? 0 : 1; i < n; i++) {
    const [mx, my] = m(p[i]!, p[(i + 1) % p.length]!);
    d += `Q${r2(p[i]![0])} ${r2(p[i]![1])} ${r2(mx)} ${r2(my)}`;
  }
  if (!fechado) d += `L${r2(p.at(-1)![0])} ${r2(p.at(-1)![1])}`;
  return fechado ? `${d}Z` : d;
}

/** Níveis igualmente espaçados entre o mínimo e o máximo do relevo. */
export function niveis(c: Campo, quantos: number, margem = 0.08): number[] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const x of c.v) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  const a = lo + (hi - lo) * margem;
  const b = hi - (hi - lo) * margem;
  return Array.from({ length: quantos }, (_, k) => a + ((b - a) * (k + 0.5)) / quantos);
}

/** Sombreado do relevo na própria grade (o navegador amplia suave); luz vinda de (lx, ly). */
export function sombreado(c: Campo, lx: number, ly: number, cor: [number, number, number], forca = 1): ImageData {
  const { gw, gh, v } = c;
  const img = new ImageData(gw, gh);
  const L = Math.hypot(lx, ly, 1);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const dx = (v[j * gw + Math.min(gw - 1, i + 1)]! - v[j * gw + Math.max(0, i - 1)]!) * gw * 0.9;
      const dy = (v[Math.min(gh - 1, j + 1) * gw + i]! - v[Math.max(0, j - 1) * gw + i]!) * gh * 0.9;
      const n = Math.hypot(dx, dy, 1);
      const luz = Math.max(0, (-dx * lx - dy * ly + 1) / (n * L));
      const sombra = Math.pow(luz, 1.6);
      const p = (j * gw + i) * 4;
      img.data[p] = cor[0];
      img.data[p + 1] = cor[1];
      img.data[p + 2] = cor[2];
      img.data[p + 3] = Math.round(255 * Math.min(1, sombra * forca * 0.9));
    }
  return img;
}

/** Rota suave atravessando o desenho (Catmull-Rom), com os marcos onde ela faz curva. */
export function rota(semente: number, w: number, h: number, pontos = 5): { d: string; marcos: [number, number][] } {
  const rnd = aleatorio(semente);
  const p: [number, number][] = Array.from({ length: pontos }, (_, k) => [w * (0.04 + (0.92 * k) / (pontos - 1)), h * (0.22 + rnd() * 0.56)]);
  let d = `M${r2(p[0]![0])} ${r2(p[0]![1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!;
    const b = p[i]!;
    const c = p[i + 1]!;
    const e = p[Math.min(p.length - 1, i + 2)]!;
    d += `C${r2(b[0] + (c[0] - a[0]) / 6)} ${r2(b[1] + (c[1] - a[1]) / 6)} ${r2(c[0] - (e[0] - b[0]) / 6)} ${r2(c[1] - (e[1] - b[1]) / 6)} ${r2(c[0])} ${r2(c[1])}`;
  }
  return { d, marcos: [p[1]!, p[3]!] };
}
