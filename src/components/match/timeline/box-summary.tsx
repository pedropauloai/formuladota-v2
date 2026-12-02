"use client";

// O box de quem está em foco (e da comparação, lado a lado), até o instante: quantas paradas, quanto tempo fora e o
// preço delas, separado em ouro perdido, ouro entregue ao inimigo e farm que deixou de fazer morto.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { boxSummary, stopsOf, type BoxSummary as Box } from "@/lib/dota/timeline/box";
import { clock } from "@/lib/dota/timeline/instant";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { useNumberFormats } from "./format";
import type { TimelineApi } from "./use-timeline";

const LABEL = "font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-text-faded";
const CELL = "text-right font-body text-[0.8rem] tabular-nums";

export function BoxSummary({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const columns = api.selected.map((player) => ({ player, box: boxSummary(stopsOf(data, player, api.t)) }));
  if (columns.length === 0) return null;
  const rows: { key: string; value: (b: Box) => string; strong?: boolean }[] = data.deathsComplete
    ? [
        { key: "colStops", value: (b) => String(b.stops) },
        { key: "colTimeOut", value: (b) => clock(b.timeOut) },
        { key: "boxLost", value: (b) => fmt.full(b.goldLost) },
        { key: "boxFed", value: (b) => fmt.full(b.goldFed) },
        { key: "boxMissed", value: (b) => fmt.full(b.missedFarm) },
        { key: "colPrice", value: (b) => (b.price === null ? "-" : fmt.full(b.price)), strong: true },
      ]
    : [{ key: "colStops", value: (b) => String(b.stops) }];
  const grid = columns.length === 2 ? "grid-cols-[minmax(0,1fr)_4.5rem_4.5rem]" : "grid-cols-[minmax(0,1fr)_5rem]";
  return (
    <section aria-label={t("boxTitle")} className="flex flex-col gap-0.5 border-t border-border-subtle/60 pt-2">
      <div className={cn("grid items-center gap-x-2", grid)}>
        <span className={LABEL}>{t("boxTitle")}</span>
        {columns.map(({ player }) => {
          const p = data.players[player];
          return p?.heroIcon ? <Image key={player} src={p.heroIcon} alt={p.heroName} title={p.heroName} width={18} height={18} unoptimized className="ml-auto size-[18px] rounded-sm" /> : <span key={player} />;
        })}
      </div>
      {rows.map((row) => (
        <div key={row.key} className={cn("grid items-center gap-x-2", grid)}>
          <span className="font-body text-[0.75rem] text-text-muted">{t(row.key)}</span>
          {columns.map(({ player, box }) => (
            <span key={player} className={cn(CELL, row.strong ? "font-display-condensed text-lg leading-tight text-gold" : "text-text-body")}>
              {row.value(box)}
            </span>
          ))}
        </div>
      ))}
      {!data.deathsComplete && <p className="font-body text-[0.7rem] leading-snug text-text-faded">{t("boxNoPrice")}</p>}
    </section>
  );
}
