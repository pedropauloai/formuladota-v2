"use client";

// PROTÓTIPO, direção A: selo cunhado, fundo de placa gravada ou de esmalte em células, a brasa da forja e
// a plaqueta de metal que o cosmético põe no lugar do jogador.

import { useEffect, useId, useMemo, useRef, type CSSProperties } from "react";
import { Crown, Shield } from "lucide-react";
import { useReducedMotion } from "@/lib/particles/hooks";
import { cn } from "@/lib/utils";
import { itensDe, type Contexto, type ItemAmostra, type Jogador } from "../amostra";
import { aleatorio } from "../semente";
import { Defs, Gema, Pino } from "./aro";
import { LIGA, METAL_DA_RARIDADE, ondas, pintarEsmalte, raios, roseta } from "./metal";
import styles from "./reliquia.module.css";

const ORDEM = { comum: 0, raro: 1, epico: 2, lendario: 3, imortal: 4 } as const;

const limpo = (s: string) => `a${s.replace(/[^a-zA-Z0-9]/g, "")}`;

/** Moeda cunhada: aro de metal, raios gravados e o símbolo em relevo. */
export function SeloForjado({ item, tamanho: T }: { item: ItemAmostra; tamanho: number }) {
  const id = limpo(useId());
  const imortal = item.raridade === "imortal";
  const metal = imortal ? "obsidiana" : METAL_DA_RARIDADE[item.raridade];
  const liga = LIGA[metal];
  const c = T / 2;
  const R = T / 2 - 0.6;
  const s = R * 1.02;
  const Icone = imortal ? Crown : Shield;
  return (
    <svg data-selo width={T} height={T} viewBox={`0 0 ${T} ${T}`} overflow="visible" aria-label={item.id} className="shrink-0">
      <Defs id={id} metal={metal} />
      <defs>
        <radialGradient id={`${id}-face`} cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor={imortal ? "#2a2f3a" : liga.faixas[3]![1]} />
          <stop offset="0.55" stopColor={imortal ? "#0d0f13" : liga.faixas[2]![1]} />
          <stop offset="1" stopColor={imortal ? "#020203" : liga.faixas[1]![1]} />
        </radialGradient>
      </defs>
      <circle cx={c} cy={c} r={R} fill={imortal ? `url(#${id}-ouro)` : `url(#${id}-metal)`} stroke="#000" strokeOpacity={0.75} strokeWidth={0.6} />
      <circle cx={c} cy={c} r={R * 0.8} fill={`url(#${id}-face)`} />
      {T >= 22 && <path d={raios(c, c, R * 0.25, R * 0.78, 40)} stroke={imortal ? "#e3cf9e" : liga.sombra} strokeOpacity={imortal ? 0.18 : 0.4} strokeWidth={0.35} />}
      <circle cx={c} cy={c} r={R * 0.8} fill="none" stroke={`url(#${id}-dentro)`} strokeWidth={Math.max(0.6, T * 0.03)} />
      <Icone x={c - s / 2 + 0.5} y={c - s / 2 + 0.6} size={s} color="#000" strokeWidth={2.6} opacity={0.7} />
      <Icone x={c - s / 2 - 0.35} y={c - s / 2 - 0.35} size={s} color={imortal ? "#fff6df" : liga.luz} strokeWidth={2.2} opacity={0.8} />
      <Icone x={c - s / 2} y={c - s / 2} size={s} color={imortal ? "#c8aa6e" : liga.faixas[2]![1]} strokeWidth={2.2} />
      {imortal && <Gema id={id} x={c} y={c - R * 0.86} r={Math.max(1.3, T * 0.09)} cor="verde" brilha={false} />}
    </svg>
  );
}

/** Placa de aço com guilhochê: ondas de cédula e uma roseta de relojoaria, com a luz passando. */
export function PlacaGravada() {
  const id = limpo(useId());
  const desenho = useMemo(() => ({ ondas: ondas(340, 320, 30, 3, 0.3), roseta: roseta(262, 96, 128, 26, 9) }), []);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute inset-0 size-full" viewBox="0 0 340 320" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`${id}-aco`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4a525d" />
            <stop offset="0.38" stopColor="#2b3139" />
            <stop offset="0.62" stopColor="#3a414b" />
            <stop offset="1" stopColor="#14171b" />
          </linearGradient>
          <radialGradient id={`${id}-vinheta`} cx="0.62" cy="0.32" r="0.9">
            <stop offset="0.4" stopColor="#000" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.6} />
          </radialGradient>
        </defs>
        <rect width="340" height="320" fill={`url(#${id}-aco)`} />
        <path d={desenho.ondas} fill="none" stroke="#0b0d10" strokeOpacity={0.55} strokeWidth={0.7} />
        <path d={desenho.ondas} transform="translate(0 0.7)" fill="none" stroke="#e6e9ee" strokeOpacity={0.2} strokeWidth={0.5} />
        <path d={desenho.roseta} fill="none" stroke="#0b0d10" strokeOpacity={0.5} strokeWidth={0.6} />
        <path d={desenho.roseta} transform="translate(0.5 0.6)" fill="none" stroke="#f5f6f8" strokeOpacity={0.3} strokeWidth={0.45} />
        <rect width="340" height="320" fill={`url(#${id}-vinheta)`} />
      </svg>
      <span className={styles.varredura} />
    </span>
  );
}

/** Esmalte vermelho em células de ouro, pintado uma vez no tamanho real do cartão. */
export function EsmalteRubro({ celulas = 7, pino = true }: { celulas?: number; pino?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const id = limpo(useId());
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const caixa = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(8, Math.round(caixa.width * dpr));
    const h = Math.max(8, Math.round(caixa.height * dpr));
    canvas.width = w;
    canvas.height = h;
    pintarEsmalte(ctx, w, h, 19, w / celulas);
  }, [celulas]);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <canvas ref={ref} className="absolute inset-0 size-full" />
      <span className="absolute inset-0 bg-[linear-gradient(170deg,rgba(255,255,255,0.14),transparent_38%,rgba(0,0,0,0.35))]" />
      <span className={styles.varredura} />
      {pino && (
        <svg className="absolute right-2 top-2" width="22" height="22" viewBox="0 0 22 22" overflow="visible">
          <Defs id={id} metal="ouro" />
          <Pino id={id} cx={11} cy={11} p={20} />
        </svg>
      )}
    </span>
  );
}

/** Brasa da forja: brilho quente que sobe do pé e fagulhas com posição fixa pela semente. */
export function BrasaDaForja({ quantas = 16, altura = 220, semente = 5, forte = true }: { quantas?: number; altura?: number; semente?: number; forte?: boolean }) {
  const reduzido = useReducedMotion();
  const rnd = aleatorio(semente);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        className="absolute inset-x-0 bottom-0 h-3/4"
        style={{ background: `radial-gradient(70% 90% at 50% 115%, rgba(255,122,36,${forte ? 0.42 : 0.25}), rgba(196,33,33,${forte ? 0.16 : 0.08}) 45%, transparent 72%)` }}
      />
      {!reduzido &&
        Array.from({ length: quantas }, (_, i) => (
          <span
            key={i}
            className={styles.brasa}
            style={{ top: "auto", bottom: 0, left: `${4 + rnd() * 92}%`, "--dur": `${3 + rnd() * 3}s`, "--delay": `${-rnd() * 6}s`, "--drift": `${(rnd() - 0.5) * 40}px`, "--rise": `${altura * (0.45 + rnd() * 0.5)}px` } as CSSProperties}
          />
        ))}
    </span>
  );
}

export function NomeForjado({ jogador, className }: { jogador: Jogador; className?: string }) {
  return <span className={cn(className, jogador.equip.nome && styles.nomeOuro)}>{jogador.nome}</span>;
}

function melhorItem(j: Jogador): ItemAmostra | null {
  return itensDe(j).sort((a, b) => ORDEM[b.raridade] - ORDEM[a.raridade])[0] ?? null;
}

/** Plaqueta: a moldura vira uma placa de metal atrás do nome, com o esmalte vermelho de quem tem o passe. */
export function Plaqueta({ jogador, contexto }: { jogador: Jogador; contexto: Contexto }) {
  const melhor = melhorItem(jogador);
  const gravura = useMemo(() => ondas(240, 48, 9, jogador.semente, 0.28), [jogador.semente]);
  if (!melhor || melhor.raridade === "comum") return null;
  const liga = LIGA[METAL_DA_RARIDADE[melhor.raridade]];
  const passe = itensDe(jogador).some((i) => i.passe);
  const brasa = !!jogador.equip.fumaca;
  return (
    <span
      aria-hidden="true"
      className={cn("pointer-events-none absolute overflow-hidden rounded-[3px]", contexto === "placar" ? "inset-x-1 inset-y-[4px]" : "inset-x-1 inset-y-[3px]")}
      style={{
        background: `linear-gradient(180deg, ${liga.faixas[3]![1]}21, ${liga.faixas[1]![1]}12 55%, rgba(0,0,0,0.22)), linear-gradient(90deg, rgba(0,0,0,0.15), ${liga.faixas[2]![1]}10 60%, ${liga.faixas[3]![1]}1c)`,
        boxShadow: `inset 0 1px 0 ${liga.aresta}66, inset 0 -1px 0 rgba(0,0,0,0.7), inset 1px 0 0 ${liga.aresta}22, 0 0 0 1px rgba(0,0,0,0.45)`,
      }}
    >
      <svg className="absolute inset-y-0 right-0 h-full w-[55%] [mask-image:linear-gradient(to_right,transparent,black_45%)]" viewBox="0 0 240 48" preserveAspectRatio="none">
        <path d={gravura} fill="none" stroke={liga.luz} strokeOpacity={0.12} strokeWidth={0.7} />
      </svg>
      {passe && (
        <span
          className="absolute inset-y-0 left-0 w-[6px]"
          style={{ background: "linear-gradient(180deg, #ff7466, #c42121 45%, #5e0b0b)", boxShadow: "inset -1px 0 0 #e3cf9e, inset 1px 0 0 rgba(255,255,255,0.25), 1px 0 0 rgba(0,0,0,0.6)" }}
        />
      )}
      {brasa && <BrasaDaForja quantas={contexto === "sala" ? 7 : 5} altura={46} semente={jogador.semente} forte={false} />}
    </span>
  );
}
