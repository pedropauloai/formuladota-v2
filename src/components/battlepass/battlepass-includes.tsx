// "O que vem no Battlepass", ao lado do painel na primeira dobra: as salas do site (pausadas até a
// enquete da liga chegar a 50), o selo e a garantia. A party com o PPA não entra: ela se vende por
// partida na /party (decisão do PPA, 30/11/2026). Desenhado no servidor.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BadgeCheck, ShieldCheck, Swords, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { META_LIGA, progressoDaMeta } from "@/lib/enquete/liga";
import { HexBadge, Panel, plate } from "@/components/v2";
import { CARD_TITLE, SECTION_TITLE } from "./layout";

function SmallBenefit({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Panel as="article" className="flex h-full items-start gap-4 p-5">
      <HexBadge size={46}>{icon}</HexBadge>
      <div className="min-w-0 flex-1 space-y-2">
        <h3 className={CARD_TITLE}>{title}</h3>
        {children}
      </div>
    </Panel>
  );
}

/** Quantos já disseram Sim na enquete da liga, até a meta: a régua da volta das salas. */
export function PollProgress({ yes, className }: { yes: number | null; className?: string }) {
  const t = useTranslations("battlepass");
  // Com zero votos a barra vazia diria "ninguém quer": ela aparece a partir do primeiro Sim.
  if (yes === null || yes <= 0) return null;
  const label = t("roomsPoll", { count: yes, goal: META_LIGA });
  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={META_LIGA}
        aria-valuenow={Math.min(yes, META_LIGA)}
        className="h-1.5 overflow-hidden rounded-sm bg-bg-deep ring-1 ring-inset ring-border-subtle"
      >
        <div className="h-full bg-gold" style={{ width: `${progressoDaMeta(yes)}%` }} />
      </div>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  );
}

function RoomsBenefit({ roomsOn, pollYes }: { roomsOn: boolean; pollYes: number | null }) {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<Swords size={20} className="text-gold" aria-hidden="true" />} title={roomsOn ? t("roomsTitleOn") : t("roomsTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("roomsText")}</p>
      {!roomsOn && <p className="text-sm leading-relaxed text-text-muted">{t("roomsPaused", { goal: META_LIGA })}</p>}
      {!roomsOn && <PollProgress yes={pollYes} className="pt-1" />}
    </SmallBenefit>
  );
}

function BadgeBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<BadgeCheck size={20} className="text-gold" aria-hidden="true" />} title={t("badgeTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("badgeText")}</p>
      <div aria-hidden="true" className="flex items-center gap-2.5 rounded-sm border border-border-subtle bg-bg-deep/60 px-3 py-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-bg-elevated text-text-muted">
          <User size={16} />
        </span>
        <span className="truncate text-sm font-medium text-text-display">{t("badgeSample")}</span>
        <span className={cn(plate({ kind: "tag", tone: "gold" }), "shrink-0")}>{t("badgeLabel")}</span>
      </div>
    </SmallBenefit>
  );
}

function GuaranteeBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<ShieldCheck size={20} className="text-gold" aria-hidden="true" />} title={t("guaranteeCardTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("guaranteeCardText")}</p>
    </SmallBenefit>
  );
}

interface IncludesProps {
  /** Salas de volta (flag fila_competitiva): some o aviso de pausa. */
  roomsOn: boolean;
  /** "Sim" na enquete da liga, com a flag dela ligada; null sem enquete. */
  pollYes: number | null;
}

export function BattlepassIncludes({ roomsOn, pollYes }: IncludesProps) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-leva" className="space-y-4 2xl:space-y-5">
      <h2 id="bp-leva" className={SECTION_TITLE}>
        {t("includesTitle")}
      </h2>
      <div className="grid gap-4 2xl:gap-5">
        <RoomsBenefit roomsOn={roomsOn} pollYes={pollYes} />
        <BadgeBenefit />
        <GuaranteeBenefit />
      </div>
    </section>
  );
}
