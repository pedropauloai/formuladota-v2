"use client";

// A legenda dos ícones do minimapa e das faixas de eventos (pedido do PPA, 02/12/2026): uma seção fixa abaixo do
// mapa, com cada ícone desenhado igual ao do mapa e das faixas. Sempre visível (Pedro, 05/12/2026): sem botão de
// abrir/fechar — a legenda fica fixa na parte inferior da página, abaixo do mapa.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Castle, Crown, Droplet, Gem, RotateCcw, Sparkles, TowerControl } from "lucide-react";
import { RoshanIcon } from "./map-marks";

const SWATCH = "size-4 shrink-0";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 10 10" className={SWATCH} aria-hidden="true">
      {children}
    </svg>
  );
}

// Os ícones do mapa, no mesmo desenho do minimapa (instant-minimap.tsx e hero-layer.tsx).
const MAP_ITEMS: { key: string; icon: ReactNode }[] = [
  { key: "tower", icon: <Svg><rect x={2.5} y={2.5} width={5} height={5} rx={0.6} className="fill-play-primary stroke-bg-deep" strokeWidth={0.6} /></Svg> },
  { key: "barracks", icon: <Svg><rect x={3.2} y={3.2} width={3.6} height={3.6} rx={0.5} className="fill-play-primary stroke-bg-deep" strokeWidth={0.6} /></Svg> },
  { key: "fort", icon: <Svg><rect x={1.2} y={1.2} width={7.6} height={7.6} rx={0.8} className="fill-play-primary stroke-bg-deep" strokeWidth={0.6} /></Svg> },
  { key: "fallen", icon: <Svg><rect x={2.5} y={2.5} width={5} height={5} rx={0.6} className="fill-none stroke-text-faded" strokeWidth={0.8} /></Svg> },
  { key: "obs", icon: <Svg><circle cx={5} cy={5} r={2.3} className="fill-play-primary stroke-bg-deep" strokeWidth={0.8} /></Svg> },
  { key: "sentry", icon: <Svg><rect x={3.2} y={3.2} width={3.6} height={3.6} transform="rotate(45 5 5)" className="fill-bg-deep/40 stroke-play-primary" strokeWidth={0.9} /></Svg> },
  { key: "death", icon: <Svg><path d="M2.5,2.5 L7.5,7.5 M7.5,2.5 L2.5,7.5" className="stroke-brand-text" strokeWidth={1.4} /></Svg> },
  { key: "fight", icon: <Svg><circle cx={5} cy={5} r={3.6} className="fill-gold/10 stroke-gold-bright" strokeWidth={0.9} /></Svg> },
  { key: "roshan", icon: <RoshanIcon /> },
  { key: "portal", icon: <Svg><path d="M2.5,7.5 L2.5,4.5 Q5,1.5 7.5,4.5 L7.5,7.5" fill="none" stroke="#c4a2ff" strokeWidth={0.9} strokeLinecap="round" /></Svg> },
  { key: "trail", icon: <Svg><path d="M1,8 L4,5 L6,6 L9,2" fill="none" className="stroke-gold-bright" strokeWidth={1.2} strokeLinecap="round" /></Svg> },
];

const LANE_ICON = { size: 14, className: "text-play-primary", "aria-hidden": true } as const;

// Os ícones das faixas embaixo do gráfico, no mesmo desenho de event-lane.tsx e player-lane.tsx.
const LANE_ITEMS: { key: string; icon: ReactNode }[] = [
  { key: "firstblood", icon: <Droplet {...LANE_ICON} /> },
  { key: "towerDown", icon: <TowerControl {...LANE_ICON} /> },
  { key: "barracksDown", icon: <Castle {...LANE_ICON} /> },
  { key: "fortDown", icon: <Crown {...LANE_ICON} strokeWidth={2.5} /> },
  { key: "roshanKill", icon: <RoshanIcon /> },
  { key: "tormentor", icon: <Gem {...LANE_ICON} /> },
  { key: "fightBar", icon: <span className="h-3 w-5 shrink-0 rounded-sm bg-play-primary/35" /> },
  { key: "kill", icon: <span className="size-2 shrink-0 rounded-full bg-gold-bright ring-2 ring-bg-deep" /> },
  { key: "deathPrice", icon: <span className="shrink-0 rounded-[2px] bg-brand-primary px-1 font-display-condensed text-[0.7rem] leading-4 text-text-display">1,2k</span> },
  { key: "buyback", icon: <RotateCcw size={13} className="text-gold-bright" aria-hidden="true" /> },
  { key: "rune", icon: <Sparkles size={12} className="text-gold-cream" aria-hidden="true" /> },
];

function Section({ title, items }: { title: string; items: { key: string; icon: ReactNode }[] }) {
  const t = useTranslations("linhaTempo.legend");
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="font-display text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-text-faded">{title}</h3>
      <ul className="flex flex-col gap-1.5">
        {items.map((it) => (
          <li key={it.key} className="flex items-center gap-2 font-body text-[0.78rem] leading-tight text-text-body">
            <span className="flex w-5 shrink-0 justify-center">{it.icon}</span>
            {t(it.key)}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MapLegend() {
  const t = useTranslations("linhaTempo.legend");
  return (
    <div data-legenda className="mt-2 rounded border border-white/15 bg-bg-deep p-3">
      <div className="mb-2">
        <span className="font-display-condensed text-xl uppercase leading-none text-text-display">{t("title")}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-4">
        <Section title={t("map")} items={MAP_ITEMS} />
        <Section title={t("lanes")} items={LANE_ITEMS} />
      </div>
    </div>
  );
}
