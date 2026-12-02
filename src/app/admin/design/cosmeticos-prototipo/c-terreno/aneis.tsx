"use client";

// PROTÓTIPO, direção C: a foto é o planalto e o cosmético são as curvas de nível em volta dela; o selo é
// um cume visto de cima. A rota vermelha do Battlepass corre por cima do terreno.

import { useMemo, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/particles/hooks";
import { Foto } from "../foto";
import { cadeias, relevo, suavizar, type Cadeia } from "./relevo";
import styles from "./terreno.module.css";

export interface Curvas {
  cor: string;
  quantas: number;
  /** Quantas curvas têm um trecho de luz correndo. */
  flui?: number;
  brilho?: boolean;
  tinta?: boolean;
  rota?: boolean;
  luz?: boolean;
  /** Quanto o ruído entorta as curvas (1 = relevo cheio). */
  agito?: number;
  /** Folga em volta da foto, como fração do lado. */
  folga?: number;
  semente?: number;
}

export const RUBRO = "#ee3b30";

function sdBox(x: number, y: number, h: number, r: number) {
  const qx = Math.abs(x) - h + r;
  const qy = Math.abs(y) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** O ponto a uma fração do comprimento de um traço. */
export function pontoEm(k: Cadeia, f: number): [number, number] {
  const seg = k.p.map((p, i) => (i ? Math.hypot(p[0] - k.p[i - 1]![0], p[1] - k.p[i - 1]![1]) : 0));
  const total = seg.reduce((s, v) => s + v, 0);
  let alvo = total * f;
  for (let i = 1; i < k.p.length; i++) {
    if (alvo <= seg[i]!) {
      const t = alvo / seg[i]!;
      return [k.p[i - 1]![0] + (k.p[i]![0] - k.p[i - 1]![0]) * t, k.p[i - 1]![1] + (k.p[i]![1] - k.p[i - 1]![1]) * t];
    }
    alvo -= seg[i]!;
  }
  return k.p.at(-1)!;
}

export function Losango({ x, y, r }: { x: number; y: number; r: number }) {
  return <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} fill="#c42121" stroke="#f0e6cf" strokeWidth={Math.max(0.6, r * 0.28)} />;
}

export function AneisDeNivel({ src, nome, tamanho: S, curvas }: { src: string; nome: string; tamanho: number; curvas: Curvas | null }) {
  const reduzido = useReducedMotion();
  const M = curvas ? Math.round(S * (curvas.folga ?? 0.3)) : 0;
  const B = S + 2 * M;
  const desenho = useMemo(() => {
    if (!curvas) return null;
    const grade = Math.min(72, Math.max(36, Math.round(B / 1.4)));
    const forma = (x: number, y: number) => {
      const d = sdBox(x - B / 2, y - B / 2, S / 2, 3);
      return d < 0 ? 0.4 : (-d / M) * 1.2;
    };
    const agito = curvas.agito ?? 1;
    const c = relevo(B, B, grade, grade, curvas.semente ?? 3, B * 0.42, (x, y) => forma(x, y) / Math.max(agito, 0.2));
    const niveis = Array.from({ length: curvas.quantas }, (_, k) => 0.36 - (k * 1.02) / Math.max(curvas.quantas, 2));
    return niveis.map((n) => cadeias(c, n).filter((k) => k.fechado || k.p.length > 8));
  }, [curvas, B, S, M]);

  if (!curvas || !desenho)
    return (
      <span data-avatar className="block shrink-0">
        <Foto src={src} nome={nome} tamanho={S} style={{ borderRadius: 3 }} />
      </span>
    );

  const largura = S >= 44 ? 1 : 0.8;
  const caminhos = desenho.map((ks) => ks.map((k) => suavizar(k.p, k.fechado)).join(""));
  const rotaK = curvas.rota ? desenho[Math.min(desenho.length - 1, 1)]?.[0] : undefined;
  const rotaD = rotaK ? suavizar(rotaK.p, rotaK.fechado) : "";
  return (
    <span data-avatar className="relative block shrink-0" style={{ width: S, height: S }}>
      <Foto src={src} nome={nome} tamanho={S} style={{ borderRadius: 3, boxShadow: `0 0 0 1px ${curvas.cor}88` }} />
      <svg aria-hidden="true" width={B} height={B} viewBox={`0 0 ${B} ${B}`} overflow="visible" className="pointer-events-none absolute" style={{ left: -M, top: -M }}>
        {curvas.tinta && caminhos.map((d, i) => <path key={`t${i}`} d={d} fill={curvas.cor} fillOpacity={0.07} />)}
        {curvas.brilho && caminhos.map((d, i) => <path key={`b${i}`} d={d} fill="none" stroke={curvas.cor} strokeOpacity={0.16} strokeWidth={largura * 3.2} />)}
        {caminhos.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={curvas.cor} strokeOpacity={Math.max(0.28, 0.95 - i * (0.6 / Math.max(1, caminhos.length)))} strokeWidth={i === 0 ? largura * 1.25 : largura} />
        ))}
        {!reduzido &&
          caminhos.slice(0, curvas.flui ?? 0).map((d, i) => (
            <path key={`f${i}`} d={d} pathLength={100} fill="none" stroke="#fff6df" strokeWidth={largura * 1.6} strokeLinecap="round" className={i % 2 ? styles.fluiLenta : styles.flui} />
          ))}
        {rotaK && (
          <g>
            <path d={rotaD} fill="none" stroke="#c42121" strokeOpacity={0.35} strokeWidth={largura * 4} />
            <path d={rotaD} fill="none" stroke={RUBRO} strokeWidth={largura * 1.5} className={reduzido ? undefined : styles.rota} />
            {[0.12, 0.62].map((f) => {
              const [x, y] = pontoEm(rotaK, f);
              return <Losango key={f} x={x} y={y} r={Math.max(2.2, S * 0.075)} />;
            })}
            {!reduzido && (
              <circle r={Math.max(1.2, S * 0.035)} fill="#fff">
                <animateMotion dur="4.5s" repeatCount="indefinite" path={rotaD} />
              </circle>
            )}
          </g>
        )}
      </svg>
      {curvas.luz && !reduzido && <span aria-hidden="true" className={styles.luzC} style={{ left: -M, top: -M, width: B, height: B, padding: M * 0.55, borderRadius: M } as CSSProperties} />}
    </span>
  );
}

/** Selo: um cume visto de cima dentro do hexágono. */
export function SeloCume({ raridade, tamanho: T }: { raridade: "raro" | "imortal"; tamanho: number }) {
  const ouro = raridade === "imortal";
  const cor = ouro ? "#e3cf9e" : "#2ddc83";
  const caminhos = useMemo(() => {
    const c = relevo(48, 48, 40, 40, ouro ? 17 : 29, 22, (x, y) => -Math.hypot(x - 26, y - 22) / 26);
    return Array.from({ length: ouro ? 7 : 5 }, (_, k) => cadeias(c, 0.42 - k * 0.17).map((q) => suavizar(q.p, q.fechado)).join(""));
  }, [ouro]);
  const hex = "M24 2 43 13v22L24 46 5 35V13Z";
  return (
    <svg data-selo width={T} height={T} viewBox="0 0 48 48" aria-label={raridade} className="shrink-0">
      <clipPath id={`cume-${raridade}`}>
        <path d={hex} />
      </clipPath>
      <path d={hex} fill="#0b0e11" />
      <g clipPath={`url(#cume-${raridade})`}>
        {ouro && caminhos.map((d, i) => <path key={`t${i}`} d={d} fill="#c8aa6e" fillOpacity={0.09} />)}
        {caminhos.map((d, i) => <path key={i} d={d} fill="none" stroke={cor} strokeOpacity={0.95 - i * 0.09} strokeWidth={i % 3 === 0 ? 1.6 : 1} />)}
      </g>
      <path d={hex} fill="none" stroke={cor} strokeWidth={2.4} strokeLinejoin="round" />
      {ouro && <path d="M26 15.5 29.5 21.5H22.5Z" fill="#fff6df" />}
    </svg>
  );
}
