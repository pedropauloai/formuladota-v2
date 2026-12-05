// O feed de eventos da página de replay (o "Kills & objectives" do D2Edge):
// lutas, objetivos e mortes, em ordem de tempo, com clique para abrir o
// instante (a luta 5 s antes do início, como o botão "próxima luta").
// O filtro por herói/papel (HeroFilter) restringe mortes e compras ao foco;
// lutas e objetivos são do time e não se filtram por herói.

"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/dota/timeline/instant";
import { lutaReplayStart } from "@/lib/dota/timeline/replay-links";
import type { TimelineApi } from "./use-timeline";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { HeroFilterValue } from "./hero-filter";

const KIND_LABEL_KEYS = ["building", "roshan", "aegis", "tormentor", "firstblood"] as const;
type ObjectiveKindKey = (typeof KIND_LABEL_KEYS)[number];

export function ReplayEventFeed({ data, api, filter }: {
  data: TimelineData;
  api: TimelineApi;
  filter: HeroFilterValue;
}) {
  const t = useTranslations("linhaTempo");
  // As chaves são traduzidas aqui (não por variável), para o i18n tipado aceitar.
  const objectiveLabel: Record<ObjectiveKindKey, string> = {
    building: t("objectiveBuilding"),
    roshan: t("objectiveRoshan"),
    aegis: t("objectiveAegis"),
    tormentor: t("objectiveTormentor"),
    firstblood: t("objectiveFirstblood"),
  };
  const rows: { key: string; t: number; pin: number; label: string; tone: "gold" | "red" | "muted" }[] = [];

  for (const [i, f] of data.fights.entries()) {
    rows.push({
      key: `luta-${i}`,
      t: f.start,
      pin: lutaReplayStart(f),
      label: t("replayFight", { radiant: f.radiantDeaths, dire: f.direDeaths, ouro: Math.abs(f.goldSwing).toLocaleString("pt-BR") }),
      tone: "gold",
    });
  }
  for (const [i, o] of data.objectives.entries()) {
    rows.push({
      key: `obj-${i}`,
      t: o.t,
      pin: Math.max(0, o.t - 5),
      label: (KIND_LABEL_KEYS as readonly string[]).includes(o.kind) ? objectiveLabel[o.kind as ObjectiveKindKey] : objectiveLabel.building,
      tone: o.kind === "roshan" || o.kind === "tormentor" ? "red" : "muted",
    });
  }
  for (const d of data.deaths) {
    if (filter.player !== null && d.victim !== filter.player) continue;
    const p = data.players[d.victim];
    if (!p) continue;
    rows.push({
      key: `morte-${d.victim}-${d.t}`,
      t: d.t,
      pin: Math.max(0, d.t - 5),
      label: t("replayDeath", { heroi: p.heroName, preco: d.price !== null ? d.price.toLocaleString("pt-BR") : "—" }),
      tone: "red",
    });
  }
  rows.sort((a, b) => a.t - b.t);

  return (
    <section aria-label={t("replayFeed")} className="flex min-h-0 flex-col gap-1.5">
      <h2 className="font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-faded">
        {t("replayFeed")} <span className="text-text-muted">· {rows.length}</span>
      </h2>
      {rows.length === 0 ? (
        <p className="font-body text-sm text-text-muted">{t("replayFeedEmpty")}</p>
      ) : (
        <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto pr-1 xl:max-h-[26rem]">
          {rows.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => api.pin(r.pin)}
                className={cn(
                  "flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-left font-body text-sm hover:bg-bg-elevated",
                  r.t <= api.t ? "text-text-body" : "text-text-muted",
                )}
              >
                <span className="shrink-0 font-display-condensed tabular-nums text-text-display">{clock(r.t)}</span>
                <span className={cn("size-2 shrink-0 self-center rounded-full", r.tone === "gold" ? "bg-gold-bright" : r.tone === "red" ? "bg-brand-primary" : "bg-text-faded")} aria-hidden="true" />
                <span className="min-w-0">{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
