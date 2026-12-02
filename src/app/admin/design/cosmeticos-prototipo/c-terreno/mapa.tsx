"use client";

// PROTÓTIPO, direção C: o mapa topográfico do fundo de perfil, a faixa de terreno que ele vira no lugar do
// jogador, a neblina de curvas (fumaça) e o nome com a curva por baixo.

import { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "@/lib/particles/hooks";
import { cn } from "@/lib/utils";
import { itensDe, type Contexto, type Jogador } from "../amostra";
import { curva, niveis, relevo, rota, sombreado } from "./relevo";
import { Losango, RUBRO } from "./aneis";
import styles from "./terreno.module.css";

export type Paleta = "prata" | "verde" | "ouro" | "misto";

const COR: Record<Paleta, [string, string]> = {
  prata: ["#8a8d93", "#e8eaee"],
  verde: ["#00a456", "#5ce69d"],
  ouro: ["#a98d54", "#f0e6cf"],
  misto: ["#00a456", "#e3cf9e"],
};

interface Mapa {
  w: number;
  h: number;
  semente: number;
  paleta: Paleta;
  curvas: number;
  flui?: number;
  rota?: boolean;
  sombra?: boolean;
  cume?: boolean;
  fundo?: boolean;
  className?: string;
  traco?: number;
}

const mistura = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

function Sombra({ w, h, semente }: { w: number; h: number; semente: number }) {
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = relevo(w, h, Math.round(w / 3), Math.round(h / 3), semente, w * 0.3);
    for (const [ref, lx, ly] of [[a, -1, -1], [b, 1, -0.6]] as const) {
      const cv = ref.current;
      const ctx = cv?.getContext("2d");
      if (!cv || !ctx) continue;
      cv.width = c.gw;
      cv.height = c.gh;
      ctx.putImageData(sombreado(c, lx, ly, [255, 214, 150], 0.55), 0, 0);
    }
  }, [w, h, semente]);
  return (
    <>
      <canvas ref={a} className={styles.solA} style={{ mixBlendMode: "screen" }} />
      <canvas ref={b} className={styles.solB} style={{ mixBlendMode: "screen" }} />
    </>
  );
}

/** Mapa topográfico gerado: curvas que vão do verde do vale ao ouro do cume, com curva mestra a cada quatro. */
export function MapaTopografico({ w, h, semente, paleta, curvas, flui = 0, rota: comRota, sombra, cume, fundo = true, className, traco = 1 }: Mapa) {
  const reduzido = useReducedMotion();
  const desenho = useMemo(() => {
    const c = relevo(w, h, Math.round(w / 4), Math.round(h / 4), semente, w * 0.3);
    let alto = 0;
    for (let i = 1; i < c.v.length; i++) if (c.v[i]! > c.v[alto]!) alto = i;
    const pico: [number, number] = [((alto % c.gw) / (c.gw - 1)) * w, (Math.floor(alto / c.gw) / (c.gh - 1)) * h];
    return { linhas: niveis(c, curvas).map((n) => curva(c, n)), pico, trilha: comRota ? rota(semente + 1, w, h) : null };
  }, [w, h, semente, curvas, comRota]);
  const [baixo, alto] = COR[paleta];
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {fundo && <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_70%_30%,#151b1f_0%,#0c0f12_55%,#07090b_100%)]" />}
      {sombra && <Sombra w={w} h={h} semente={semente} />}
      <svg className="absolute inset-0 size-full" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
        {desenho.linhas.map((d, i) => {
          const mestra = i % 4 === 3;
          return <path key={i} d={d} fill="none" stroke={mistura(baixo, alto, i / Math.max(1, curvas - 1))} strokeOpacity={mestra ? 0.85 : 0.5} strokeWidth={(mestra ? 1.3 : 0.7) * traco} />;
        })}
        {!reduzido &&
          desenho.linhas
            .filter((_, i) => i % 4 === 3)
            .slice(0, flui)
            .map((d, i) => <path key={`f${i}`} d={d} pathLength={100} fill="none" stroke="#fff6df" strokeWidth={1.6 * traco} strokeLinecap="round" className={i % 2 ? styles.fluiLenta : styles.flui} />)}
        {cume && (
          <g>
            <path className={reduzido ? undefined : styles.cume} d={`M${desenho.pico[0]} ${desenho.pico[1] - 6}l5 8.5h-10Z`} fill="#f0e6cf" />
          </g>
        )}
        {desenho.trilha && (
          <g>
            <path d={desenho.trilha.d} fill="none" stroke="#c42121" strokeOpacity={0.4} strokeWidth={5 * traco} />
            <path d={desenho.trilha.d} fill="none" stroke={RUBRO} strokeWidth={1.8 * traco} className={reduzido ? undefined : styles.rota} />
            {desenho.trilha.marcos.map(([x, y]) => <Losango key={x} x={x} y={y} r={5 * traco} />)}
            {!reduzido && (
              <circle r={2.4 * traco} fill="#fff">
                <animateMotion dur="7s" repeatCount="indefinite" path={desenho.trilha.d} />
              </circle>
            )}
          </g>
        )}
      </svg>
    </span>
  );
}

/** Neblina de curvas (fumaça): um campo largo de linhas finas que deriva e sobe do pé do cartão. */
export function NeblinaDeCurvas({ semente = 61 }: { semente?: number }) {
  const linhas = useMemo(() => {
    const c = relevo(680, 320, 150, 72, semente, 150);
    return niveis(c, 16).map((n) => curva(c, n));
  }, [semente]);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(90%_75%_at_50%_100%,black_20%,transparent_75%)]">
      <svg className={cn("absolute left-0 top-0 h-full w-[200%]", styles.neblina)} viewBox="0 0 680 320" preserveAspectRatio="xMinYMid slice">
        {linhas.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={i % 2 ? "#e3cf9e" : "#5ce69d"} strokeOpacity={0.6} strokeWidth={1.1} />
        ))}
      </svg>
    </span>
  );
}

/** O fundo de perfil de cada item (a mesma semente no cartão, na identidade e na vitrine). */
export const MAPA_DO_FUNDO = {
  "fundo-epico": { semente: 41, paleta: "misto" as Paleta, curvas: 22, flui: 1 },
  "fundo-lendario": { semente: 73, paleta: "ouro" as Paleta, curvas: 26, flui: 2, rota: true, sombra: true, cume: true },
};

/** Faixa de terreno: o fundo do perfil (ou o terreno da melhor peça) vira a placa do jogador na linha. */
export function FaixaDeTerreno({ jogador, contexto }: { jogador: Jogador; contexto: Contexto }) {
  const itens = itensDe(jogador);
  if (itens.length === 0) return null;
  const passe = itens.some((i) => i.passe);
  const fundo = jogador.equip.fundo ? MAPA_DO_FUNDO[jogador.equip.fundo as keyof typeof MAPA_DO_FUNDO] : null;
  const melhor = itens.some((i) => i.raridade === "imortal" || i.raridade === "lendario") ? "ouro" : itens.some((i) => i.raridade !== "comum") ? "verde" : "prata";
  const w = contexto === "placar" ? 900 : 520;
  return (
    <span className={cn("pointer-events-none absolute inset-0 overflow-hidden", "[mask-image:linear-gradient(to_right,transparent_0%,black_14%,black_62%,transparent_100%)]")} style={{ opacity: fundo ? 0.55 : 0.36 }}>
      <MapaTopografico w={w} h={56} semente={fundo?.semente ?? jogador.semente} paleta={fundo?.paleta ?? melhor} curvas={fundo ? 9 : 6} flui={fundo ? 1 : 0} rota={passe} fundo={false} traco={0.8} />
    </span>
  );
}

export function NomeDeCume({ jogador, className }: { jogador: Jogador; className?: string }) {
  if (!jogador.equip.nome) return <span className={className}>{jogador.nome}</span>;
  return (
    <span className={cn("relative inline-block pb-[3px]", className)}>
      <span className={styles.nomeCume}>{jogador.nome}</span>
      <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[5px] w-full" viewBox="0 0 100 6" preserveAspectRatio="none">
        <path d="M0 4C12 1 20 6 33 3.5S55 0.5 68 3.6 88 5.5 100 2.5" fill="none" stroke="#a98d54" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <path d="M0 4C12 1 20 6 33 3.5S55 0.5 68 3.6 88 5.5 100 2.5" pathLength={100} fill="none" stroke="#fff6df" strokeWidth={1.4} vectorEffect="non-scaling-stroke" className={styles.flui} />
      </svg>
    </span>
  );
}
