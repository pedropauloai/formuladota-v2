"use client";

// PROTÓTIPO, direção A: a moldura forjada em SVG em volta da foto quadrada. Metal polido em faixas,
// bisel claro e escuro, gravura, esmalte vermelho do Battlepass, gemas, pino e a luz que corre o metal.

import { useId, useMemo, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/particles/hooks";
import { aleatorio } from "../semente";
import { Foto } from "../foto";
import { LIGA, ondas, type Metal } from "./metal";
import styles from "./reliquia.module.css";

export interface Forja {
  metal: Metal;
  /** Espessura da banda como fração do lado da foto. */
  largura: number;
  gravura?: boolean;
  brilho?: "nenhum" | "passagem" | "continuo";
  rubro?: boolean;
  pino?: boolean;
  gemas?: "cantos" | "topo";
  rebites?: boolean;
  brasas?: boolean;
  filete?: boolean;
}

const retangulo = (inset: number, lado: number, rx: number) => ({ x: inset, y: inset, width: lado - inset * 2, height: lado - inset * 2, rx, ry: rx });

/** Contorno da banda (fora menos dentro), para recortar a gravura só no metal. */
function banda(B: number, e: number, rxFora: number, rxDentro: number) {
  const q = (x: number, y: number, w: number, h: number, r: number) =>
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  return q(0, 0, B, B, rxFora) + q(e, e, B - 2 * e, B - 2 * e, rxDentro);
}

export function Gema({ x, y, r, cor, id, brilha = true }: { x: number; y: number; r: number; cor: "verde" | "rubi" | "ouro"; id: string; brilha?: boolean }) {
  const tons = cor === "verde" ? ["#b9ffd9", "#00c466", "#00572d"] : cor === "rubi" ? ["#ffb3ad", "#e0302a", "#5e0b0b"] : ["#fff6df", "#e3cf9e", "#7b6232"];
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
    return [x + r * Math.cos(a), y + r * Math.sin(a)] as const;
  });
  const mesa = pts.map(([px, py]) => `${x + (px - x) * 0.5},${y + (py - y) * 0.5}`).join(" ");
  return (
    <g>
      <circle cx={x} cy={y} r={r + Math.max(0.6, r * 0.28)} fill={`url(#${id}-metal)`} stroke="#000" strokeOpacity={0.6} strokeWidth={0.5} />
      {pts.map(([px, py], i) => {
        const [qx, qy] = pts[(i + 1) % 8]!;
        return <polygon key={i} points={`${x},${y} ${px},${py} ${qx},${qy}`} fill={tons[i % 3 === 0 ? 0 : i % 2 ? 1 : 2]} />;
      })}
      <polygon points={mesa} fill={tons[1]} opacity={0.85} />
      <circle cx={x - r * 0.3} cy={y - r * 0.32} r={Math.max(0.5, r * 0.22)} fill="#fff" opacity={0.9} />
      {brilha && <path className={styles.glint} d={`M${x} ${y - r * 1.9}L${x + r * 0.22} ${y - r * 0.22}L${x + r * 1.9} ${y}L${x + r * 0.22} ${y + r * 0.22}L${x} ${y + r * 1.9}L${x - r * 0.22} ${y + r * 0.22}L${x - r * 1.9} ${y}L${x - r * 0.22} ${y - r * 0.22}Z`} fill="#fff" />}
    </g>
  );
}

/** O pino hexagonal do Battlepass: ouro, esmalte vermelho e o cume claro. */
export function Pino({ cx, cy, p, id }: { cx: number; cy: number; p: number; id: string }) {
  const hex = (r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(" ");
  const s = p * 0.3;
  return (
    <g>
      <polygon points={hex(p / 2)} fill={`url(#${id}-ouro)`} stroke="#000" strokeOpacity={0.7} strokeWidth={0.6} />
      <polygon points={hex(p * 0.36)} fill={`url(#${id}-esmalte)`} />
      <path d={`M${cx - s} ${cy + s * 0.55}L${cx} ${cy - s * 0.6}L${cx + s} ${cy + s * 0.55}`} fill="none" stroke="#f0e6cf" strokeWidth={Math.max(0.8, p * 0.09)} strokeLinejoin="round" />
    </g>
  );
}

export function Defs({ id, metal }: { id: string; metal: Metal }) {
  const liga = LIGA[metal];
  return (
    <defs>
      <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
        {liga.faixas.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
      </linearGradient>
      <linearGradient id={`${id}-ouro`} x1="0" y1="0" x2="1" y2="1">
        {LIGA.ouro.faixas.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
      </linearGradient>
      <linearGradient id={`${id}-esmalte`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ff7466" />
        <stop offset="0.42" stopColor="#d4271f" />
        <stop offset="1" stopColor="#5e0b0b" />
      </linearGradient>
      <linearGradient id={`${id}-fora`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={liga.luz} stopOpacity={0.9} />
        <stop offset="1" stopColor="#000" stopOpacity={0.7} />
      </linearGradient>
      <linearGradient id={`${id}-dentro`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity={0.75} />
        <stop offset="1" stopColor={liga.luz} stopOpacity={0.7} />
      </linearGradient>
    </defs>
  );
}

function Brasas({ lado, semente, quantas }: { lado: number; semente: number; quantas: number }) {
  const rnd = aleatorio(semente);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0">
      {Array.from({ length: quantas }, (_, i) => (
        <span
          key={i}
          className={styles.brasa}
          style={{ left: `${10 + rnd() * 80}%`, "--dur": `${2.4 + rnd() * 2.2}s`, "--delay": `${-rnd() * 4}s`, "--drift": `${(rnd() - 0.5) * lado * 0.5}px`, "--rise": `${lado * (0.5 + rnd() * 0.6)}px` } as CSSProperties}
        />
      ))}
    </span>
  );
}

export function AroForjado({ src, nome, tamanho: S, forja }: { src: string; nome: string; tamanho: number; forja: Forja | null }) {
  const reduzido = useReducedMotion();
  const id = `a${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const e = forja ? Math.max(2, Math.round(S * forja.largura)) : 0;
  const g = forja ? (S >= 44 ? 2 : 1) : 0;
  const B = S + 2 * (g + e);
  const ra = S >= 44 ? 4 : 3;
  const gravura = useMemo(() => (forja?.gravura ? ondas(B, B, Math.max(6, Math.round(B / 2.6)), 5) : ""), [forja?.gravura, B]);
  if (!forja)
    return (
      <span data-avatar className="block shrink-0">
        <Foto src={src} nome={nome} tamanho={S} style={{ borderRadius: ra }} />
      </span>
    );

  const liga = LIGA[forja.metal];
  const rxC = ra + g + e / 2;
  const meio = retangulo(e / 2, B, rxC);
  const perimetro = 2 * (meio.width + meio.height) - 8 * rxC + 2 * Math.PI * rxC;
  const fenda = Math.max(1.2, e * 0.6);
  const canto = (k: number) => e / 2 + rxC * (1 - Math.SQRT1_2) + (k ? B - e - 2 * rxC * (1 - Math.SQRT1_2) : 0);
  const anima = !reduzido && forja.brilho && forja.brilho !== "nenhum";

  return (
    <span data-avatar className="relative block shrink-0" style={{ width: B, height: B }}>
      <Foto src={src} nome={nome} tamanho={S} className="absolute" style={{ left: g + e, top: g + e, borderRadius: ra }} />
      <svg aria-hidden="true" width={B} height={B} viewBox={`0 0 ${B} ${B}`} overflow="visible" className="pointer-events-none absolute inset-0">
        <Defs id={id} metal={forja.metal} />
        <clipPath id={`${id}-banda`}>
          <path d={banda(B, e, ra + g + e, ra + g)} clipRule="evenodd" fillRule="evenodd" />
        </clipPath>
        <rect {...retangulo(g + e - 0.5, B, ra + 0.5)} fill="none" stroke="#000" strokeOpacity={0.8} strokeWidth={1} />
        <rect {...meio} fill="none" stroke={`url(#${id}-metal)`} strokeWidth={e} />
        {gravura && (
          <g clipPath={`url(#${id}-banda)`}>
            <path d={gravura} fill="none" stroke={liga.sombra} strokeOpacity={0.55} strokeWidth={0.45} />
            <path d={gravura} transform="translate(0.45 0.45)" fill="none" stroke={liga.luz} strokeOpacity={0.3} strokeWidth={0.35} />
          </g>
        )}
        {forja.filete && (
          <>
            <rect {...retangulo(e * 0.12, B, rxC + e * 0.38)} fill="none" stroke={`url(#${id}-ouro)`} strokeWidth={Math.max(0.8, e * 0.2)} />
            <rect {...retangulo(e * 0.88, B, rxC - e * 0.38)} fill="none" stroke={`url(#${id}-ouro)`} strokeWidth={Math.max(0.7, e * 0.16)} />
          </>
        )}
        {forja.rubro && (
          <rect {...meio} fill="none" stroke={`url(#${id}-esmalte)`} strokeWidth={e * 0.5} strokeDasharray={`${perimetro / 8 - fenda} ${fenda}`} strokeDashoffset={-fenda / 2 + rxC * 0.8} />
        )}
        <rect {...retangulo(0.6, B, ra + g + e - 0.6)} fill="none" stroke={`url(#${id}-fora)`} strokeWidth={0.9} />
        <rect {...retangulo(e - 0.5, B, ra + g + 0.5)} fill="none" stroke={`url(#${id}-dentro)`} strokeWidth={0.8} />
        <rect {...retangulo(0, B, ra + g + e)} fill="none" stroke="#000" strokeOpacity={0.65} strokeWidth={0.8} />
        {forja.rebites &&
          [[B / 2, e / 2], [B / 2, B - e / 2], [e / 2, B / 2], [B - e / 2, B / 2]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={Math.max(0.8, e * 0.26)} fill={liga.sombra} />
              <circle cx={x! - e * 0.06} cy={y! - e * 0.06} r={Math.max(0.6, e * 0.18)} fill={liga.luz} opacity={0.85} />
            </g>
          ))}
        {forja.gemas === "cantos" &&
          [0, 1].flatMap((i) => [0, 1].map((j) => <Gema key={`${i}${j}`} id={id} x={canto(i)} y={canto(j)} r={Math.max(1.4, e * 0.62)} cor="verde" brilha={!reduzido && i === 1 && j === 0} />))}
        {forja.gemas === "topo" && <Gema id={id} x={B / 2} y={e / 2} r={Math.max(2, e * 0.95)} cor="verde" brilha={!reduzido} />}
        {forja.pino && <Pino id={id} cx={B / 2} cy={e / 2} p={Math.max(9, S * 0.3)} />}
      </svg>
      {anima && <span aria-hidden="true" className={forja.brilho === "continuo" ? styles.luzGira : styles.luzPassa} style={{ "--borda": `${e}px`, borderRadius: ra + g + e, padding: e } as CSSProperties} />}
      {forja.brasas && !reduzido && <Brasas lado={B} semente={S * 7 + B} quantas={S >= 44 ? 9 : 5} />}
    </span>
  );
}
