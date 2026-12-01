// Aba Objetivos: a linha do tempo de torres, barracas, Roshan e first blood, cada uma na cor do time que fez.
// Em duas colunas na tela larga, para a partida inteira caber sem rolar.

import { Castle, Crown, Droplet, Shield, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import type { ObjectiveEvent } from "@/lib/dota/match-objectives";
import { TEAM_NAME_KEY, TEAM_TEXT } from "@/components/match/team";

const ICON = {
  tower: Castle,
  barracks: Shield,
  roshan: Crown,
  firstblood: Droplet,
  aegis: Swords,
} as const;

function EventRow({ o }: { o: ObjectiveEvent }) {
  const t = useTranslations("scoreboard");
  const Icon = ICON[o.kind];
  const tone = o.team ? TEAM_TEXT[o.team] : "text-gold";
  return (
    <li className="grid break-inside-avoid grid-cols-[4.5rem_1.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border-subtle/40 py-2">
      <span className="font-body text-sm font-semibold tabular-nums text-text-muted">{t("durationMin", { min: o.min })}</span>
      <span className="flex size-7 items-center justify-center rounded-sm bg-bg-deep/70 ring-1 ring-border-subtle">
        <Icon size={14} className={tone} aria-hidden="true" />
      </span>
      <span className="truncate font-body text-sm font-medium text-text-display">{o.text}</span>
      {o.team && <span className={cn("font-display text-xs font-semibold uppercase tracking-[0.12em]", tone)}>{t(TEAM_NAME_KEY[o.team])}</span>}
    </li>
  );
}

export function ObjectivesPanel({ objectives }: { objectives: ObjectiveEvent[] }) {
  const t = useTranslations("scoreboard");
  if (!objectives.length) {
    return (
      <Panel className="px-5 py-4">
        <p className="font-body text-sm text-text-muted">{t("objectivesEmpty")}</p>
      </Panel>
    );
  }
  return (
    <Panel className="px-5 py-3">
      <ol className="gap-x-10 lg:columns-2">
        {objectives.map((o, i) => (
          <EventRow key={i} o={o} />
        ))}
      </ol>
    </Panel>
  );
}
