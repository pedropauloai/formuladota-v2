"use client";

// As faixas de eventos embaixo do gráfico, na mesma escala de tempo: os objetivos da partida (prédios, Roshan,
// Atormentador, primeiro sangue) e as lutas (a barra de cada uma na cor de quem levou o ouro). A faixa de cada herói
// em foco fica em player-lane.tsx. Clicar num evento leva o cursor até ele; o mouse em cima abre a dica com o
// acontecimento inteiro (event-tip.ts).

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Castle, Crown, Droplet, Gem, TowerControl } from "lucide-react";
import type { ObjectiveMark, TimelineData } from "@/lib/dota/timeline/types";
import { dicaEvento, type AtributosDica, type SemDica } from "@/lib/dota/dicas/alvo";
import { cn } from "@/lib/utils";
import { fightLabel, objectiveLabel } from "./event-labels";
import { useNumberFormats } from "./format";
import { useFrame } from "./time-frame";
import { useEventTips } from "./use-event-tips";
import { fightReplayStart } from "@/lib/dota/timeline/replay-navigation";
import type { TimelineApi } from "./use-timeline";
import { RoshanIcon } from "./map-marks";

export interface LaneItem {
  key: string;
  t: number;
  label: string;
  node: ReactNode;
  /** Altura (e largura) do ícone, para empilhar o que encosta. */
  size: number;
  /** Largura, quando não é quadrado (a etiqueta com o preço da morte). */
  width?: number;
  /** A dica de mouse (item comprado ou acontecimento): ela substitui o title (o instante aparece no gráfico). */
  dica?: AtributosDica | SemDica;
}

/** Em que linha da faixa cada item fica: a primeira em que não encosta no anterior. */
function rowsOf(items: LaneItem[], xOf: (t: number) => number, maxRows: number): number[] {
  const ends: number[] = [];
  return items.map((it) => {
    const x = xOf(it.t);
    const half = (it.width ?? it.size) / 2;
    let row = ends.findIndex((end) => end <= x - half);
    if (row === -1) row = ends.length < maxRows ? ends.length : ends.indexOf(Math.min(...ends));
    ends[row] = x + half + 1;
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
          title={it.dica?.["data-dica"] ? undefined : it.label}
          aria-label={it.label}
          {...it.dica}
          onClick={() => api.pin(it.t)}
          onPointerEnter={() => api.preview(it.t)}
          className="absolute grid -translate-x-1/2 place-items-center rounded-sm transition-transform duration-(--motion-duration-micro) hover:scale-125"
          style={{ left: scale.xOf(it.t), top: (rows[i] ?? 0) * rowHeight + (rowHeight - it.size) / 2, width: it.width ?? it.size, height: it.size }}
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
  // O Roshan é a cabeça desenhada (o mesmo ícone do mapa e da legenda), não o escudo nem a letra "R".
  if (o.kind === "roshan") return <RoshanIcon />;
  if (o.kind === "tormentor") return <Gem {...props} />;
  if (o.kind === "firstblood") return <Droplet {...props} />;
  const b = data.buildings.find((x) => x.id === o.buildingId);
  if (b?.kind === "fort") return <Crown {...props} strokeWidth={2.5} />;
  return b?.kind === "barracks" ? <Castle {...props} /> : <TowerControl {...props} />;
}

export function ObjectiveLane({ data, api, className }: { data: TimelineData; api: TimelineApi; className?: string }) {
  const t = useTranslations("linhaTempo");
  useEventTips(data);
  // O índice é o da lista inteira (com a Égide): é o endereço da dica do acontecimento.
  const items = data.objectives.flatMap((o, i) =>
    o.kind === "aegis"
      ? []
      : [{ key: `o${i}`, t: o.t, label: objectiveLabel(t, data, o), node: objectiveIcon(data, o), size: 16, dica: dicaEvento({ tipo: "objetivo", indice: i }, { focavel: false }) }],
  );
  return <Lane api={api} items={items} rowHeight={18} maxRows={3} className={className} />;
}

export function FightLane({ data, api, className }: { data: TimelineData; api: TimelineApi; className?: string }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const scale = useFrame();
  useEventTips(data);
  return (
    <div className={cn("relative h-4", className)}>
      {data.fights.map((f, i) => {
        const left = scale.xOf(f.start);
        const width = Math.max(5, scale.xOf(f.end) - left);
        const label = fightLabel(t, f, fmt.full(Math.abs(f.goldSwing)));
        return (
          <button
            key={f.start}
            type="button"
            tabIndex={-1}
            aria-label={label}
            {...dicaEvento({ tipo: "batalha", indice: i }, { focavel: false })}
            onClick={() => api.pin(fightReplayStart(f))}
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

