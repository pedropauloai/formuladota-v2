"use client";

// O box de quem está em foco (e da comparação, uma linha cada), até o instante: quantas paradas, quanto tempo fora e
// o preço delas, separado em ouro perdido, ouro entregue ao inimigo e farm que deixou de fazer morto. Deitado embaixo
// do minimapa grande, para tudo caber na tela de 1920x1080 sem rolar.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { boxSummary, stopsOf, type BoxSummary as Box } from "@/lib/dota/timeline/box";
import { clock } from "@/lib/dota/timeline/instant";
import { DETAIL_LIMIT } from "@/lib/dota/timeline/selection";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { dicaEstatistica, dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { IdEstatistica } from "@/lib/dota/dicas/estatisticas";
import { DICA_TEXTO } from "@/components/match/shared";
import { useNumberFormats } from "./format";
import type { TimelineApi } from "./use-timeline";

const LABEL = "font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-text-faded";
const CELL = "text-right font-body text-[0.8rem] tabular-nums";

export function BoxSummary({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const rows = api.selected.slice(0, DETAIL_LIMIT).map((player) => ({ player, box: boxSummary(stopsOf(data, player, api.t)) }));
  if (rows.length === 0) return null;
  const columns: { key: string; dica: IdEstatistica; value: (b: Box) => string; strong?: boolean }[] = data.deathsComplete
    ? [
        { key: "colStops", dica: "boxStops", value: (b) => String(b.stops) },
        { key: "colTimeOut", dica: "boxTimeOut", value: (b) => clock(b.timeOut) },
        { key: "boxLost", dica: "boxLost", value: (b) => fmt.full(b.goldLost) },
        { key: "boxFed", dica: "boxFed", value: (b) => fmt.full(b.goldFed) },
        { key: "boxMissed", dica: "boxMissed", value: (b) => fmt.full(b.missedFarm) },
        { key: "colPrice", dica: "boxPrice", value: (b) => (b.price === null ? "-" : fmt.full(b.price)), strong: true },
      ]
    : [{ key: "colStops", dica: "boxStops", value: (b) => String(b.stops) }];
  const grid = data.deathsComplete ? "grid-cols-[minmax(0,1fr)_repeat(6,auto)]" : "grid-cols-[minmax(0,1fr)_auto]";
  return (
    <section aria-label={t("boxTitle")} className={cn("grid items-center gap-x-3 gap-y-0.5 border-t border-border-subtle/60 pt-2", grid)}>
      <span className={cn(LABEL, "col-span-full pb-0.5")}>{t("boxTitle")}</span>
      <span aria-hidden="true" />
      {columns.map((c) => (
        <span key={c.key} className={cn(LABEL, "text-right")}>
          <span {...dicaEstatistica(c.dica)} className={DICA_TEXTO}>{t(c.key)}</span>
        </span>
      ))}
      {rows.map(({ player, box }) => {
        const p = data.players[player];
        return [
          <span key={`h${player}`} className="flex min-w-0 items-center">
            {p?.heroIcon && (
              <span {...dicaHeroi(p.heroId)} className="shrink-0 rounded-sm">
                <Image src={p.heroIcon} alt={p.heroName} width={18} height={18} unoptimized className="block size-[18px] rounded-sm" />
              </span>
            )}
          </span>,
          ...columns.map((c) => (
            <span key={`${player}-${c.key}`} className={cn(CELL, c.strong ? "font-display-condensed text-lg leading-tight text-gold" : "text-text-body")}>
              {c.value(box)}
            </span>
          )),
        ];
      })}
      {!data.deathsComplete && <p className="col-span-full font-body text-[0.7rem] leading-snug text-text-faded">{t("boxNoPrice")}</p>}
    </section>
  );
}
