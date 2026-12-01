"use client";

// As faixas de eventos embaixo do gráfico, na mesma escala de tempo: os objetivos da partida (prédios, Roshan,
// Atormentador, primeiro sangue), as lutas (a barra de cada uma na cor de quem levou o ouro) e os eventos de um
// jogador (abates, mortes, buybacks, runas e compras). Clicar num evento leva o cursor até ele.

import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Castle, Crown, Droplet, Gem, RotateCcw, Shield, Skull, Sparkles, TowerControl } from "lucide-react";
import type { ObjectiveMark, TimelineData } from "@/lib/dota/timeline/types";
import { clock } from "@/lib/dota/timeline/instant";
import { cn } from "@/lib/utils";
import { deathLabel, fightLabel, objectiveLabel } from "./event-labels";
import { useNumberFormats } from "./format";
import { useFrame } from "./time-frame";
import type { TimelineApi } from "./use-timeline";

export interface LaneItem {
  key: string;
  t: number;
  label: string;
  node: ReactNode;
  /** Largura do ícone, para empilhar o que encosta. */
  size: number;
}

/** Em que linha da faixa cada item fica: a primeira em que não encosta no anterior. */
function rowsOf(items: LaneItem[], xOf: (t: number) => number, maxRows: number): number[] {
  const ends: number[] = [];
  return items.map((it) => {
    const x = xOf(it.t);
    let row = ends.findIndex((end) => end <= x - it.size / 2);
    if (row === -1) row = ends.length < maxRows ? ends.length : ends.indexOf(Math.min(...ends));
    ends[row] = x + it.size / 2 + 1;
    return row;
  });
}

export function Lane({ api, items, rowHeight, maxRows = 2, label, className }: { api: TimelineApi; items: LaneItem[]; rowHeight: number; maxRows?: number; label?: ReactNode; className?: string }) {
  const scale = useFrame();
  const sorted = [...items].sort((a, b) => a.t - b.t);
  const rows = rowsOf(sorted, scale.xOf, maxRows);
  const used = Math.max(1, ...rows.map((r) => r + 1));
  return (
    <div className={cn("relative", className)} style={{ height: used * rowHeight }}>
      {label && <div className="absolute inset-y-0 left-0 flex items-center" style={{ width: scale.left - 6 }}>{label}</div>}
      {sorted.map((it, i) => (
        <button
          key={it.key}
          type="button"
          tabIndex={-1}
          title={it.label}
          aria-label={it.label}
          onClick={() => api.pin(it.t)}
          onPointerEnter={() => api.preview(it.t)}
          className="absolute grid -translate-x-1/2 place-items-center rounded-sm transition-transform duration-(--motion-duration-micro) hover:scale-125"
          style={{ left: scale.xOf(it.t), top: (rows[i] ?? 0) * rowHeight + (rowHeight - it.size) / 2, width: it.size, height: it.size }}
        >
          {it.node}
        </button>
      ))}
    </div>
  );
}

const TEAM_TEXT = { radiant: "text-play-primary", dire: "text-brand-text" } as const;

function objectiveIcon(data: TimelineData, o: ObjectiveMark): ReactNode {
  const tone = TEAM_TEXT[o.team ?? "radiant"];
  const props = { size: 14, className: tone, "aria-hidden": true } as const;
  if (o.kind === "roshan") return <Shield {...props} strokeWidth={2.5} />;
  if (o.kind === "tormentor") return <Gem {...props} />;
  if (o.kind === "firstblood") return <Droplet {...props} />;
  const b = data.buildings.find((x) => x.id === o.buildingId);
  if (b?.kind === "fort") return <Crown {...props} strokeWidth={2.5} />;
  return b?.kind === "barracks" ? <Castle {...props} /> : <TowerControl {...props} />;
}

export function ObjectiveLane({ data, api, className }: { data: TimelineData; api: TimelineApi; className?: string }) {
  const t = useTranslations("linhaTempo");
  const items = data.objectives
    .filter((o) => o.kind !== "aegis")
    .map((o, i) => ({ key: `o${i}`, t: o.t, label: objectiveLabel(t, data, o), node: objectiveIcon(data, o), size: 16 }));
  return <Lane api={api} items={items} rowHeight={18} maxRows={3} className={className} />;
}

export function FightLane({ data, api, className }: { data: TimelineData; api: TimelineApi; className?: string }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const scale = useFrame();
  return (
    <div className={cn("relative h-4", className)}>
      {data.fights.map((f) => {
        const left = scale.xOf(f.start);
        const width = Math.max(5, scale.xOf(f.end) - left);
        const label = fightLabel(t, f, fmt.full(Math.abs(f.goldSwing)));
        return (
          <button
            key={f.start}
            type="button"
            tabIndex={-1}
            title={label}
            aria-label={label}
            onClick={() => api.pin(f.start)}
            onPointerEnter={() => api.preview(f.start)}
            className={cn(
              "absolute inset-y-0 overflow-hidden rounded-sm text-center font-display-condensed text-[0.72rem] leading-4 tabular-nums text-text-display",
              f.goldSwing >= 0 ? "bg-play-primary/35" : "bg-brand-primary/45",
            )}
            style={{ left, width }}
          >
            {width >= 22 ? `${f.direDeaths}x${f.radiantDeaths}` : null}
          </button>
        );
      })}
    </div>
  );
}

/** Os eventos de um jogador na faixa dele: abates, mortes, buybacks, runas e as compras que contam. */
export function playerItems(t: ReturnType<typeof useTranslations>, data: TimelineData, player: number): LaneItem[] {
  const hero = data.players[player]?.heroName ?? "";
  const color = data.players[player]?.color;
  const kills = (data.kills[player] ?? []).map((s, i) => ({
    key: `k${i}`, t: s, size: 10, label: t("evKill", { hero, time: clock(s) }),
    node: <span className="size-2 rounded-full ring-2 ring-bg-deep" style={{ backgroundColor: color }} />,
  }));
  const deaths = data.deaths.filter((d) => d.victim === player).map((d, i) => ({
    key: `d${i}`, t: d.t, size: 14, label: deathLabel(t, data, d), node: <Skull size={13} className="text-brand-text" aria-hidden="true" />,
  }));
  const buybacks = data.buybacks.filter((b) => b.player === player).map((b, i) => ({
    key: `b${i}`, t: b.t, size: 14, label: t("evBuyback", { hero, time: clock(b.t) }), node: <RotateCcw size={13} className="text-gold-bright" aria-hidden="true" />,
  }));
  const runes = data.runes.filter((r) => r.player === player).map((r, i) => ({
    key: `r${i}`, t: r.t, size: 14, label: t("evRune", { rune: t(`rune.${r.rune}`), hero, time: clock(r.t) }), node: <Sparkles size={12} className="text-gold-cream" aria-hidden="true" />,
  }));
  const buys = data.purchases.filter((p) => p.player === player).map((p, i) => ({
    key: `p${i}`, t: p.t, size: 16, label: t("evPurchase", { item: p.dname, hero, time: clock(p.t) }),
    node: p.img ? <Image src={p.img} alt="" width={16} height={12} unoptimized className="h-3 w-4 rounded-[1px] object-cover" /> : null,
  }));
  return [...kills, ...deaths, ...buybacks, ...runes, ...buys];
}
