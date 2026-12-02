// PROTÓTIPO, direção B: o motor de efeitos da tela. Um contexto WebGL só (o navegador aceita poucos, ~16),
// que desenha todos os efeitos visíveis num atlas fora da página e copia cada pedaço para o canvas 2D do
// seu lugar. Regras da memória do projeto: preserveDrawingBuffer, recuperação de perda de contexto e
// nunca loseContext() na limpeza.

import { fragDe, VERT } from "./shaders";

export interface Efeito {
  tipo: number;
  /** 0 pulso, 1 corrente, 2 faíscas, 3 chama. */
  estilo?: number;
  c1: string;
  c2: string;
  c3?: string;
  duplo?: boolean;
  intensidade?: number;
  semente?: number;
  /** Margem em volta da foto, em px de CSS (anel e cantos): a foto fica no meio do canvas. */
  margem?: number;
  /** Raio do canto da foto, em px de CSS. */
  raio?: number;
  /** Onde a energia nasce na linha, em px de CSS a partir da esquerda (efeito de linha). */
  origem?: number;
}

interface Alvo {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  efeito: Efeito;
  w: number;
  h: number;
  escala: number;
  visivel: boolean;
  ax: number;
  ay: number;
}

const NOMES = ["u_res", "u_org", "u_time", "u_style", "u_c1", "u_c2", "u_c3", "u_dual", "u_int", "u_seed", "u_box", "u_rad"] as const;
const QUADRO_MS = 1000 / 30;
const alvos = new Map<HTMLCanvasElement, Alvo>();
let gl: WebGLRenderingContext | null = null;
let tela: HTMLCanvasElement | null = null;
type Uniformes = Partial<Record<(typeof NOMES)[number], WebGLUniformLocation | null>>;
// Um programa por efeito, compilado na primeira vez que o efeito aparece na tela.
let programas = new Map<string, { prog: WebGLProgram; U: Uniformes } | null>();
let vs: WebGLShader | null = null;
let emUso = "";
let pronto = false;
let raf = 0;
let rodando = false;
let ultimo = 0;
let atlasW = 0;
let atlasH = 0;
let sujo = true;
let io: IntersectionObserver | null = null;
let ro: ResizeObserver | null = null;
const inicio = typeof performance === "undefined" ? 0 : performance.now();
const custo: number[] = [];

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function montar(): boolean {
  if (!gl) return false;
  programas = new Map();
  emUso = "";
  vs = gl.createShader(gl.VERTEX_SHADER);
  const buf = gl.createBuffer();
  if (!vs || !buf) return false;
  gl.shaderSource(vs, VERT);
  gl.compileShader(vs);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  sujo = true;
  return true;
}

/** O anel tem uma variante por estilo; os outros efeitos, um programa cada. */
const chave = (e: Efeito) => (e.tipo === 0 ? `0:${e.estilo ?? 1}:${e.duplo ? 1 : 0}` : String(e.tipo));

function programa(e: Efeito) {
  const k = chave(e);
  if (programas.has(k)) return programas.get(k) ?? null;
  const g = gl!;
  const fs = g.createShader(g.FRAGMENT_SHADER);
  const prog = g.createProgram();
  if (!fs || !prog || !vs) return null;
  g.shaderSource(fs, fragDe(e.tipo, e.estilo ?? 1, !!e.duplo));
  g.compileShader(fs);
  if (!g.getShaderParameter(fs, g.COMPILE_STATUS)) {
    // Fica na janela para a captura mostrar o erro do shader sem log no console do jogador.
    window.__fdShaderErro = `efeito ${k}: ${g.getShaderInfoLog(fs) ?? "erro sem detalhe"}`;
    programas.set(k, null);
    return null;
  }
  g.attachShader(prog, vs);
  g.attachShader(prog, fs);
  g.bindAttribLocation(prog, 0, "a");
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) {
    window.__fdShaderErro = `efeito ${k}: ${g.getProgramInfoLog(prog) ?? "link"}`;
    programas.set(k, null);
    return null;
  }
  const U = Object.fromEntries(NOMES.map((n) => [n, g.getUniformLocation(prog, n)])) as Uniformes;
  const p = { prog, U };
  programas.set(k, p);
  return p;
}

function criar(): boolean {
  if (gl) return pronto;
  tela = document.createElement("canvas");
  tela.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    pronto = false;
    parar();
  });
  tela.addEventListener("webglcontextrestored", () => {
    pronto = montar();
    if (pronto) comecar();
  });
  gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
  if (!gl) return false;
  window.__fdWebgl = (window.__fdWebgl ?? 0) + 1;
  pronto = montar();
  return pronto;
}

/** Prateleiras: cada efeito visível ganha um retângulo do atlas; o atlas só cresce. */
function empacotar() {
  let x = 0;
  let y = 0;
  let linha = 0;
  let largura = 0;
  const limite = 2048;
  for (const a of alvos.values()) {
    if (!a.visivel || a.w < 1 || a.h < 1) continue;
    if (x + a.w > limite) {
      x = 0;
      y += linha + 1;
      linha = 0;
    }
    a.ax = x;
    a.ay = y;
    x += a.w + 1;
    linha = Math.max(linha, a.h);
    largura = Math.max(largura, x);
  }
  const altura = y + linha;
  if (tela && (largura > atlasW || altura > atlasH)) {
    atlasW = Math.max(atlasW, largura, 1);
    atlasH = Math.max(atlasH, altura, 1);
    tela.width = atlasW;
    tela.height = atlasH;
  }
  sujo = false;
}

function desenhar(a: Alvo, t: number) {
  const g = gl!;
  const e = a.efeito;
  const p = programa(e);
  if (!p) return;
  if (emUso !== chave(e)) {
    g.useProgram(p.prog);
    emUso = chave(e);
  }
  const U = p.U;
  const vy = atlasH - a.ay - a.h;
  g.viewport(a.ax, vy, a.w, a.h);
  const m = (e.margem ?? 0) * a.escala;
  g.uniform2f(U.u_res!, a.w, a.h);
  g.uniform2f(U.u_org!, a.ax, vy);
  g.uniform1f(U.u_time!, t);
  g.uniform1f(U.u_style!, e.estilo ?? 1);
  g.uniform3fv(U.u_c1!, rgb(e.c1));
  g.uniform3fv(U.u_c2!, rgb(e.c2));
  g.uniform3fv(U.u_c3!, rgb(e.c3 ?? e.c1));
  g.uniform1f(U.u_dual!, e.duplo ? 1 : 0);
  g.uniform1f(U.u_int!, e.intensidade ?? 1);
  g.uniform1f(U.u_seed!, e.semente ?? 0);
  if (e.origem !== undefined) g.uniform4f(U.u_box!, e.origem * a.escala, 0, a.h, a.h);
  else g.uniform4f(U.u_box!, m, m, a.w - m * 2, a.h - m * 2);
  g.uniform1f(U.u_rad!, (e.raio ?? 3) * a.escala);
  g.drawArrays(g.TRIANGLES, 0, 3);
}

function quadro(agora: number) {
  if (!rodando) return;
  raf = requestAnimationFrame(quadro);
  if (agora - ultimo < QUADRO_MS || !pronto || !gl || !tela) return;
  ultimo = agora;
  const t0 = performance.now();
  if (sujo) empacotar();
  const t = (agora - inicio) / 1000;
  const visiveis = [...alvos.values()].filter((a) => a.visivel && a.w > 0 && a.h > 0).sort((x, y) => chave(x.efeito).localeCompare(chave(y.efeito)));
  for (const a of visiveis) desenhar(a, t);
  for (const a of visiveis) {
    a.ctx.clearRect(0, 0, a.w, a.h);
    a.ctx.drawImage(tela, a.ax, a.ay, a.w, a.h, 0, 0, a.w, a.h);
  }
  custo.push(performance.now() - t0);
  if (custo.length > 60) custo.shift();
  window.__fdMotorMs = custo.reduce((s, v) => s + v, 0) / custo.length;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) parar();
}

function comecar() {
  if (rodando || !pronto) return;
  rodando = true;
  raf = requestAnimationFrame(quadro);
}

function parar() {
  rodando = false;
  cancelAnimationFrame(raf);
}

function observadores() {
  io ??= new IntersectionObserver((entradas) => {
    for (const en of entradas) {
      const a = alvos.get(en.target as HTMLCanvasElement);
      if (a) a.visivel = en.isIntersecting;
    }
    sujo = true;
  });
  ro ??= new ResizeObserver((entradas) => {
    for (const en of entradas) {
      const a = alvos.get(en.target as HTMLCanvasElement);
      if (!a) continue;
      const css = en.contentBoxSize?.[0];
      const dev = en.devicePixelContentBoxSize?.[0];
      const wCss = css?.inlineSize ?? en.contentRect.width;
      const hCss = css?.blockSize ?? en.contentRect.height;
      // Teto de 2x por pixel de CSS: acima disso a fumaça e o brilho não ganham nada e custam o dobro.
      const fator = Math.min(2, dev && wCss > 0 ? dev.inlineSize / wCss : window.devicePixelRatio || 1);
      a.escala = fator;
      a.w = Math.max(1, Math.round(wCss * fator));
      a.h = Math.max(1, Math.round(hCss * fator));
      a.canvas.width = a.w;
      a.canvas.height = a.h;
    }
    sujo = true;
  });
}

/** Põe um canvas da página na fila do motor; devolve a função que o tira. */
export function registrar(canvas: HTMLCanvasElement, efeito: Efeito): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx || !criar()) return () => undefined;
  observadores();
  alvos.set(canvas, { canvas, ctx, efeito, w: 0, h: 0, escala: 1, visivel: true, ax: 0, ay: 0 });
  io!.observe(canvas);
  ro!.observe(canvas, { box: "device-pixel-content-box" });
  sujo = true;
  comecar();
  return () => {
    alvos.delete(canvas);
    io?.unobserve(canvas);
    ro?.unobserve(canvas);
    sujo = true;
    if (alvos.size === 0) parar();
  };
}

declare global {
  interface Window {
    __fdMotorMs?: number;
    __fdShaderErro?: string;
  }
}
