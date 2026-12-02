"use client";

// Os retratos dos 10 heróis (versão A), como a barra de heróis do cliente: clicar acende a linha dele e apaga as
// outras, quantos o jogador quiser; com dois, o segundo vira a comparação (VS). Morto no instante, o retrato escurece
// com o tempo que falta.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { playerAt } from "@/lib/dota/timeline/instant";
import type { Team, TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { TimelineApi } from "./use-timeline";

function Portrait({ data, p, api }: { data: TimelineData; p: TimelinePlayer; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const order = api.selected.indexOf(p.index);
  const dim = api.selected.length > 0 && order === -1;
  const respawn = playerAt(data, p.index, api.t).respawnIn;
  return (
    <button
      type="button"
      aria-pressed={order !== -1}
      onClick={() => api.toggle(p.index)}
      aria-label={`${p.heroName}, ${p.name}`}
      {...dicaHeroi(p.heroId, { focavel: false })}
      className={cn(
        "group relative flex w-full min-w-0 flex-col overflow-hidden rounded-sm bg-bg-deep text-left ring-1 ring-border-strong transition-[opacity,box-shadow] duration-(--motion-duration-micro)",
        order === 0 && "ring-2 ring-gold-bright",
        order >= 1 && "ring-2 ring-text-display",
        dim && "opacity-45 hover:opacity-80",
      )}
    >
      <span className="relative block aspect-[16/9] w-full">
        {p.heroPortrait && <Image src={p.heroPortrait} alt="" fill unoptimized sizes="128px" className={cn("object-cover", respawn !== null && "grayscale brightness-50")} />}
        {respawn !== null && (
          <span className="absolute inset-0 grid place-items-center font-display-condensed text-xl tabular-nums text-text-display">{respawn}</span>
        )}
        {order === 1 && api.selected.length === 2 && <span className="absolute right-1 top-1 rounded-sm bg-bg-deep/90 px-1 font-display text-[0.6rem] font-bold tracking-[0.1em] text-text-display">{t("vs")}</span>}
      </span>
      <span className="h-1 w-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
      <span className="truncate px-1.5 py-1 font-body text-[0.72rem] text-text-muted group-hover:text-text-display">{p.name}</span>
    </button>
  );
}

export function HeroStrip({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const group = (team: Team) => data.players.filter((p) => p.team === team);
  return (
    <div className="grid grid-cols-2 gap-4">
      {(["radiant", "dire"] as const).map((team) => (
        <div key={team} role="group" aria-label={t(team)} className="flex flex-col gap-1.5">
          <span className={cn("font-display text-[0.68rem] font-semibold uppercase tracking-[0.14em]", team === "radiant" ? "text-play-primary" : "text-brand-text")}>{t(team)}</span>
          <div className="grid grid-cols-5 gap-1.5">
            {group(team).map((p) => <Portrait key={p.index} data={data} p={p} api={api} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
