// Os itens da build no formato do guia da loja do jogo: Iniciais, Começo, Meio e Fim, com o minuto mediano da
// compra em ouro embaixo de cada item, e as Botas e os Situacionais numa faixa só. O item do núcleo (mais da metade
// compra) leva a borda dourada; a vitória de quem comprou cedo e tarde só aparece com amostra. Na faixa do topo, os
// iniciais e as botas já estão na build do topo (hero-top.tsx) e saem daqui.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import type { HeroBuild } from "@/lib/dota/hero-meta/assemble";
import { PHASES, type ItemStat, type Phase } from "@/lib/dota/hero-meta/assemble-items";
import { fmtPct, toneClass } from "../meta-parts";
import { pageLocale } from "../meta-header";
import { ItemIcon, PanelTitle } from "./hero-parts";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

const PHASE_KEYS: Record<Phase, { title: "phaseEarly" | "phaseMid" | "phaseLate"; hint: "phaseEarlyHint" | "phaseMidHint" | "phaseLateHint" }> = {
  comeco: { title: "phaseEarly", hint: "phaseEarlyHint" },
  meio: { title: "phaseMid", hint: "phaseMidHint" },
  fim: { title: "phaseLate", hint: "phaseLateHint" },
};

const COLUMN = "flex min-w-0 flex-col gap-2 px-3 py-3";
const COLUMN_TITLE = "flex items-baseline gap-2 font-display-condensed text-lg uppercase leading-none tracking-[0.05em] text-text-display";

function ItemRow({ item, t, locale, mean }: { item: ItemStat; t: T; locale: string; mean: number }) {
  const split = item.early && item.late && item.early.winRate !== null && item.late.winRate !== null ? { early: item.early.winRate, late: item.late.winRate } : null;
  const title = split
    ? t("itemSplit", { minute: item.minute, early: fmtPct(split.early, locale), late: fmtPct(split.late, locale) })
    : t("share", { value: fmtPct(item.share * 100, locale, 0) });
  return (
    <li className="flex items-center gap-3" title={title}>
      <ItemIcon id={item.itemId} core={item.core} />
      <span className="flex w-14 shrink-0 flex-col gap-0.5">
        <span className="font-display-condensed text-xl leading-none tabular-nums text-gold">{t("minute", { minute: item.minute })}</span>
        <span className="font-body text-[0.7rem] tabular-nums text-text-faded">{fmtPct(item.share * 100, locale, 0)}</span>
      </span>
      {split && (
        <span className="flex min-w-0 flex-col gap-0.5 font-body text-[0.7rem] leading-tight tabular-nums">
          <span className="truncate text-text-faded">
            {t("splitEarly", { minute: item.minute })} <span className={cn("font-semibold", toneClass(split.early, mean))}>{fmtPct(split.early, locale)}</span>
          </span>
          <span className="truncate text-text-faded">
            {t("splitLate")} <span className={cn("font-semibold", toneClass(split.late, mean))}>{fmtPct(split.late, locale)}</span>
          </span>
        </span>
      )}
    </li>
  );
}

function PhaseColumn({ phase, items, t, locale, mean }: { phase: Phase; items: ItemStat[]; t: T; locale: string; mean: number }) {
  const keys = PHASE_KEYS[phase];
  return (
    <section className={COLUMN}>
      <h3 className={COLUMN_TITLE}>
        {t(keys.title)}
        <span className="font-body text-[0.7rem] font-medium normal-case tracking-normal text-text-faded">{t(keys.hint)}</span>
      </h3>
      {items.length === 0 ? (
        <p className="font-body text-xs text-text-faded">{t("phaseEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => (
            <ItemRow key={item.itemId} item={item} t={t} locale={locale} mean={mean} />
          ))}
        </ul>
      )}
    </section>
  );
}

function StartingColumn({ build, t, locale }: { build: HeroBuild; t: T; locale: string }) {
  return (
    <section className={COLUMN}>
      <h3 className={COLUMN_TITLE}>{t("phaseStart")}</h3>
      <ul className="flex flex-wrap gap-2.5">
        {build.starting.map((s) => (
          <li key={s.itemId} className="flex flex-col items-center gap-1" title={t("share", { value: fmtPct(s.share * 100, locale, 0) })}>
            <span className="relative">
              <ItemIcon id={s.itemId} core={s.share >= 0.5} />
              {s.count > 1 && (
                <span className="absolute -bottom-1 -right-1 rounded-sm bg-bg-deep px-1 font-display-condensed text-sm leading-4 text-text-display">×{s.count}</span>
              )}
            </span>
            <span className="font-body text-[0.7rem] tabular-nums text-text-faded">{fmtPct(s.share * 100, locale, 0)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ChipStrip({ title, chips }: { title: string; chips: Array<{ id: number; label: string; hint: string }> }) {
  if (chips.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      <span className="font-display-condensed text-lg uppercase leading-none tracking-[0.05em] text-text-display">{title}</span>
      {chips.map((c) => (
        <span key={c.id} className="flex items-center gap-1.5" title={c.hint}>
          <ItemIcon id={c.id} size="sm" />
          <span className="font-body text-[0.75rem] tabular-nums text-text-muted">{c.label}</span>
        </span>
      ))}
    </div>
  );
}

export async function ItemsPanel({ build, start = true }: { build: HeroBuild; start?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const mean = build.matches > 0 ? (build.wins / build.matches) * 100 : 50;
  const share = (v: number) => fmtPct(v * 100, locale, 0);
  const boots = start ? build.boots : [];
  return (
    <section className={cn(panel("neutral"), "flex flex-col")} aria-labelledby="ficha-itens">
      <PanelTitle aside={t("coreLegend")}>
        <span id="ficha-itens">{start ? t("itemsTitle") : t("allItemsTitle")}</span>
      </PanelTitle>
      <div
        className={cn(
          "grid divide-x divide-border-subtle max-lg:grid-cols-2",
          start ? "grid-cols-[minmax(0,0.8fr)_repeat(3,minmax(0,1fr))]" : "grid-cols-3"
        )}
      >
        {start && <StartingColumn build={build} t={t} locale={locale} />}
        {PHASES.map((phase) => (
          <PhaseColumn key={phase} phase={phase} items={build.phases[phase]} t={t} locale={locale} mean={mean} />
        ))}
      </div>
      {(boots.length > 0 || build.situational.length > 0) && (
        <div className="flex flex-wrap gap-x-8 gap-y-3 border-t border-border-subtle px-3 py-3">
          <ChipStrip title={t("boots")} chips={boots.map((b) => ({ id: b.itemId, label: t("minute", { minute: b.minute }), hint: t("share", { value: share(b.share) }) }))} />
          <ChipStrip title={t("situational")} chips={build.situational.map((s) => ({ id: s.itemId, label: share(s.share), hint: t("minute", { minute: s.minute }) }))} />
        </div>
      )}
    </section>
  );
}
