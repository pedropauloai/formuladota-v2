"use client";

// O placar no instante (versão B), denso como o do cliente: por time, cada herói com K/D/A, patrimônio, last hits e
// os itens que tinha naquele segundo. Morto, o retrato escurece com o tempo que falta para voltar. Clicar na linha
// põe o herói em foco (o segundo vira comparação).

import Image from "next/image";
import { useTranslations } from "next-intl";
import { boardAt, type PlayerInstant } from "@/lib/dota/timeline/instant";
import type { Team, TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { useNumberFormats } from "./format";
import type { TimelineApi } from "./use-timeline";

const GRID = "grid grid-cols-[2.25rem_minmax(0,1fr)_4.5rem_4.5rem_2.75rem_12.5rem] items-center gap-x-2";
const HEAD = "font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-text-faded";

function Items({ s }: { s: PlayerInstant }) {
  return (
    <span className="flex items-center gap-0.5">
      {Array.from({ length: 6 }, (_, i) => {
        const item = s.items[i];
        return item?.img ? (
          <Image key={i} src={item.img} alt={item.dname} title={item.dname} width={28} height={20} unoptimized className="h-5 w-7 rounded-[2px] object-cover" />
        ) : (
          <span key={i} className="h-5 w-7 rounded-[2px] bg-bg-deep/70 ring-1 ring-border-subtle" aria-hidden="true" />
        );
      })}
      {s.neutral?.img ? (
        <Image src={s.neutral.img} alt={s.neutral.dname} title={s.neutral.dname} width={20} height={20} unoptimized className="ml-0.5 size-5 rounded-full object-cover" />
      ) : (
        <span className="ml-0.5 size-5 rounded-full bg-bg-deep/70 ring-1 ring-border-subtle" aria-hidden="true" />
      )}
    </span>
  );
}

function Row({ data, s, api }: { data: TimelineData; s: PlayerInstant; api: TimelineApi }) {
  const fmt = useNumberFormats();
  const p = data.players[s.index];
  const order = api.selected.indexOf(s.index);
  const dim = api.selected.length > 0 && order === -1;
  return (
    <li>
      <button
        type="button"
        aria-pressed={order !== -1}
        onClick={() => api.toggle(s.index)}
        className={cn(GRID, "relative w-full rounded-sm py-1 pr-2 text-left transition-colors duration-(--motion-duration-micro) hover:bg-bg-elevated/70", order !== -1 && "bg-bg-elevated", dim && "opacity-50")}
      >
        {order !== -1 && <span className={cn("absolute inset-y-1 left-0 w-[3px] rounded-full", order === 0 ? "bg-gold-bright" : "bg-text-display")} aria-hidden="true" />}
        <span className="relative ml-1.5 size-8 overflow-hidden rounded-sm" style={{ boxShadow: `inset 0 -2px 0 ${p?.color}` }}>
          {p?.heroIcon && <Image src={p.heroIcon} alt="" fill unoptimized sizes="32px" className={cn("object-cover", s.respawnIn !== null && "grayscale brightness-50")} />}
          {s.respawnIn !== null && <span className="absolute inset-0 grid place-items-center font-display-condensed text-base tabular-nums text-text-display">{s.respawnIn}</span>}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-body text-[0.82rem] font-medium text-text-display">{p?.name}</span>
          <span className="block truncate font-body text-[0.7rem] text-text-faded">{p?.heroName}</span>
        </span>
        <span className="text-right font-body text-[0.82rem] tabular-nums text-text-body">
          {s.kills}/{s.deaths}{s.assists !== null ? `/${s.assists}` : ""}
        </span>
        <span className="text-right font-body text-[0.82rem] font-semibold tabular-nums text-gold">{fmt.full(s.worth)}</span>
        <span className="text-right font-body text-[0.82rem] tabular-nums text-text-muted">{s.lh ?? "-"}</span>
        <Items s={s} />
      </button>
    </li>
  );
}

function TeamBlock({ data, team, board, api }: { data: TimelineData; team: Team; board: PlayerInstant[]; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const rows = board.filter((s) => data.players[s.index]?.team === team);
  const total = rows.reduce((sum, s) => sum + s.worth, 0);
  return (
    <section>
      <div className={cn(GRID, "relative border-b border-border-subtle/60 py-1.5 pr-2", team === "radiant" ? "bg-[linear-gradient(to_right,var(--color-play-primary-glow),transparent_55%)]" : "bg-[linear-gradient(to_right,var(--color-brand-primary-glow),transparent_55%)]")}>
        <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[3px]", team === "radiant" ? "bg-play-primary" : "bg-brand-primary")} />
        <h3 className={cn("col-span-2 pl-3 font-display-condensed text-lg uppercase leading-none tracking-[0.06em]", team === "radiant" ? "text-play-primary" : "text-brand-text")}>{t(team)}</h3>
        <span className={cn(HEAD, "text-right")}>{t("colKda")}</span>
        <span className="text-right font-display-condensed text-lg leading-none tabular-nums text-gold">{fmt.full(total)}</span>
        <span className={cn(HEAD, "text-right")}>{t("colLh")}</span>
        <span className={HEAD}>{t("colItems")}</span>
      </div>
      <ul className="py-0.5">
        {rows.map((s) => <Row key={s.index} data={data} s={s} api={api} />)}
      </ul>
    </section>
  );
}

export function InstantBoard({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const board = boardAt(data, api.t);
  return (
    <div className="flex flex-col gap-2">
      <TeamBlock data={data} team="radiant" board={board} api={api} />
      <TeamBlock data={data} team="dire" board={board} api={api} />
    </div>
  );
}
