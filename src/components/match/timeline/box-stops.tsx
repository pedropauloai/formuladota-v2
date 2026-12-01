"use client";

// As paradas no box (versão C): sem herói em foco, quanto cada jogador pagou em mortes na partida; com foco, cada
// parada dele com o tempo fora e o preço (ouro perdido + ouro entregue ao inimigo + farm que deixou de fazer).
// Clicar numa parada leva o cursor até ela.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { boxSummary, stopsOf } from "@/lib/dota/timeline/box";
import { clock } from "@/lib/dota/timeline/instant";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { killerName } from "./event-labels";
import { useNumberFormats } from "./format";
import type { TimelineApi } from "./use-timeline";

const HEAD = "font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-text-faded";
const SUMMARY_GRID = "grid grid-cols-[minmax(0,1fr)_4rem_4.5rem_5.5rem] items-center gap-x-3";
const STOP_GRID = "grid grid-cols-[3.25rem_minmax(0,1fr)_3.5rem_4.5rem_4.5rem_4.5rem_5rem] items-center gap-x-2";

function AllPlayers({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  // Até o instante: tocando, a conta do box cresce junto com a corrida.
  const rows = data.players
    .map((p) => ({ p, box: boxSummary(stopsOf(data, p.index, api.t)) }))
    .sort((a, b) => (b.box.price ?? b.box.stops) - (a.box.price ?? a.box.stops) || a.p.index - b.p.index);
  return (
    <div>
      <div className={cn(SUMMARY_GRID, "border-b border-border-subtle/60 pb-1.5")}>
        <span className={HEAD}>{t("boxTitle")}</span>
        <span className={cn(HEAD, "text-right")}>{t("colStops")}</span>
        <span className={cn(HEAD, "text-right")}>{t("colTimeOut")}</span>
        <span className={cn(HEAD, "text-right")}>{t("colPrice")}</span>
      </div>
      <ul>
        {rows.map(({ p, box }) => (
          <li key={p.index}>
            <button type="button" onClick={() => api.toggle(p.index)} className={cn(SUMMARY_GRID, "w-full rounded-sm py-1 text-left hover:bg-bg-elevated/70")}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-4 w-1 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
                {p.heroIcon && <Image src={p.heroIcon} alt="" width={20} height={20} unoptimized className="size-5 rounded-sm" />}
                <span className="truncate font-body text-[0.8rem] text-text-display">{p.heroName}</span>
              </span>
              <span className="text-right font-body text-[0.8rem] tabular-nums text-text-body">{box.stops}</span>
              <span className="text-right font-body text-[0.8rem] tabular-nums text-text-muted">{data.deathsComplete ? clock(box.timeOut) : "-"}</span>
              <span className="text-right font-body text-[0.8rem] font-semibold tabular-nums text-gold">{box.price === null ? "-" : fmt.full(box.price)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Totals({ data, player, until }: { data: TimelineData; player: number; until: number }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const box = boxSummary(stopsOf(data, player, until));
  const p = data.players[player];
  const parts = [
    { label: t("boxLost"), value: box.goldLost },
    { label: t("boxFed"), value: box.goldFed },
    { label: t("boxMissed"), value: box.missedFarm },
  ];
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-border-subtle/60 pb-2">
      <span className="flex items-center gap-2">
        {p?.heroIcon && <Image src={p.heroIcon} alt="" width={28} height={28} unoptimized className="size-7 rounded-sm" />}
        <span className="font-display-condensed text-xl uppercase leading-none text-text-display">{p?.heroName}</span>
      </span>
      <span className="font-body text-[0.8rem] text-text-muted">
        {data.deathsComplete ? t("boxStops", { count: box.stops, time: clock(box.timeOut) }) : t("boxStopsOnly", { count: box.stops })}
      </span>
      {box.price !== null && parts.map((part) => (
        <span key={part.label} className="flex flex-col">
          <span className={HEAD}>{part.label}</span>
          <span className="font-body text-[0.85rem] tabular-nums text-text-body">{fmt.full(part.value)}</span>
        </span>
      ))}
      {box.price !== null && (
        <span className="ml-auto flex flex-col items-end">
          <span className={HEAD}>{t("colPrice")}</span>
          <span className="font-display-condensed text-3xl leading-none tabular-nums text-gold">{fmt.full(box.price)}</span>
        </span>
      )}
    </div>
  );
}

function Stops({ data, api, player }: { data: TimelineData; api: TimelineApi; player: number }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const num = (n: number | null) => (n === null ? "-" : fmt.full(n));
  return (
    <ul className="mt-1">
      {stopsOf(data, player).map((s) => {
        const killer = s.killer === null ? null : data.players[s.killer];
        return (
          <li key={s.t}>
            <button type="button" onClick={() => api.pin(s.t)} className={cn(STOP_GRID, "w-full rounded-sm py-1 text-left font-body text-[0.8rem] tabular-nums hover:bg-bg-elevated/70", s.t > api.t && "opacity-40")}>
              <span className="font-display-condensed text-base leading-none text-gold-bright">{clock(s.t)}</span>
              <span className="flex min-w-0 items-center gap-1.5 text-text-body">
                {killer?.heroIcon && <Image src={killer.heroIcon} alt="" width={18} height={18} unoptimized className="size-[18px] rounded-sm" />}
                <span className="truncate">{killerName(t, data, s)}</span>
              </span>
              {data.deathsComplete && (
                <>
                  <span className="text-right text-text-muted">{s.timeDead === null ? "-" : `${s.timeDead}s`}</span>
                  <span className="text-right text-text-muted">{num(s.goldLost)}</span>
                  <span className="text-right text-text-muted">{num(s.goldFed)}</span>
                  <span className="text-right text-text-muted">{num(s.missedFarm)}</span>
                  <span className="text-right font-semibold text-gold">{num(s.price)}</span>
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function BoxStops({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const focus = api.selected[0];
  if (focus === undefined) return <AllPlayers data={data} api={api} />;
  // Sem o registro completo das mortes não há tempo fora nem preço: só a hora e quem matou.
  const heads = data.deathsComplete ? ["colTime", "colKiller", "colOut", "boxLost", "boxFed", "boxMissed", "colPrice"] : ["colTime", "colKiller"];
  return (
    <div>
      <Totals data={data} player={focus} until={api.t} />
      <div className={cn(STOP_GRID, "pt-2")}>
        {heads.map((k, i) => (
          <span key={k} className={cn(HEAD, i >= 2 && "text-right")}>{t(k)}</span>
        ))}
      </div>
      <Stops data={data} api={api} player={focus} />
      {!data.deathsComplete && <p className="mt-2 font-body text-[0.75rem] text-text-faded">{t("boxNoPrice")}</p>}
    </div>
  );
}
