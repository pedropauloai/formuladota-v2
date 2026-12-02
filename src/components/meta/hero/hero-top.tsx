// O alto da aba Build, no molde do Dota2ProTracker: o título de cada build (a do topo e a da faixa escolhida) com
// as medalhas, a janela e as partidas, e o painel dos itens principais da build do topo, na ordem da compra, cada
// um com o minuto mediano, a % de quem compra e a vitória de quem comprou, com os iniciais e as botas ao lado.

import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import type { HeroBuild } from "@/lib/dota/hero-meta/assemble";
import type { ItemStat } from "@/lib/dota/hero-meta/assemble-items";
import type { Faixa } from "@/lib/dota/hero-meta/faixas";
import { itemPath } from "@/lib/dota/hero-meta/top";
import type { BuildWindow } from "@/lib/dota/hero-meta/weeks";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { fmtPct, toneClass } from "../meta-parts";
import { pageLocale } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { FaixaMedals } from "../faixa-medals";
import { ChipStrip } from "./hero-build-items";
import { ItemIcon, PanelTitle } from "./hero-parts";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

/** "Build do topo [medalhas] Divino e Imortal: partidas de 26/11 a 02/12, no 7.42a. [8.318 partidas]" */
export async function BuildHeading({ title, faixa, window, matches }: { title: string; faixa: Faixa; window: BuildWindow | null; matches: number | null }) {
  const [t, tm, locale, labels] = await Promise.all([getTranslations("metaHero"), getTranslations("meta"), pageLocale(), faixaLabels()]);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <h2 className="font-display-condensed text-3xl uppercase leading-none tracking-[0.04em] text-text-display">{title}</h2>
      <FaixaMedals faixa={faixa} />
      <span className="font-body text-[0.8rem] text-text-body">
        {window
          ? t("buildWindow", { faixa: labels[faixa], start: formatMetaDay(window.start, locale), end: formatMetaDay(window.end, locale), patch: window.patch })
          : labels[faixa]}
      </span>
      {matches !== null && (
        <span className="rounded-sm border border-border-strong bg-bg-deep/60 px-2 py-0.5 font-body text-[0.8rem] font-semibold tabular-nums text-gold">
          {tm("matches", { count: matches })}
        </span>
      )}
    </div>
  );
}

function PathStep({ item, t, locale, mean }: { item: ItemStat; t: T; locale: string; mean: number }) {
  return (
    <span className="flex w-[5.5rem] flex-col items-center gap-1 text-center" data-item-principal={item.itemId}>
      <ItemIcon id={item.itemId} core={item.core} />
      <span className="font-display-condensed text-xl leading-none tabular-nums text-gold">{t("minute", { minute: item.minute })}</span>
      <span className="font-body text-[0.7rem] leading-tight tabular-nums text-text-faded">{t("share", { value: fmtPct(item.share * 100, locale, 0) })}</span>
      {item.winRate !== null && (
        <span className={cn("font-body text-[0.7rem] font-semibold leading-tight tabular-nums", toneClass(item.winRate, mean))}>
          {t("winShare", { value: fmtPct(item.winRate, locale) })}
        </span>
      )}
    </span>
  );
}

/** Os itens principais da build do topo, na ordem da compra, e os iniciais e as botas ao lado (embaixo, se não couber). */
export async function CorePathPanel({ build }: { build: HeroBuild }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const path = itemPath(build);
  const mean = build.matches > 0 ? (build.wins / build.matches) * 100 : 50;
  const share = (v: number) => fmtPct(v * 100, locale, 0);
  const starting = build.starting.map((s) => ({ id: s.itemId, label: s.count > 1 ? `×${s.count} · ${share(s.share)}` : share(s.share), hint: t("share", { value: share(s.share) }) }));
  const boots = build.boots.map((b) => ({ id: b.itemId, label: t("minute", { minute: b.minute }), hint: t("share", { value: share(b.share) }) }));
  return (
    <section className={cn(panel("neutral"), "flex flex-col")} aria-labelledby="ficha-itens-principais">
      <PanelTitle aside={t("coreAside")}>
        <span id="ficha-itens-principais">{t("coreTitle")}</span>
      </PanelTitle>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-4 px-3 py-4">
        {path.length === 0 ? (
          <p className="font-body text-sm text-text-muted">{t("coreEmpty")}</p>
        ) : (
          <ol className="flex flex-wrap items-start gap-y-3">
            {path.map((item, i) => (
              <li key={item.itemId} className="flex items-start">
                <PathStep item={item} t={t} locale={locale} mean={mean} />
                {i < path.length - 1 && <ChevronRight size={18} className="mt-2 shrink-0 text-text-faded" aria-hidden="true" />}
              </li>
            ))}
          </ol>
        )}
        {(starting.length > 0 || boots.length > 0) && (
          <div className="flex min-w-0 flex-1 basis-[22rem] flex-col gap-3 pt-1">
            <ChipStrip title={t("phaseStart")} chips={starting} />
            <ChipStrip title={t("boots")} chips={boots} />
          </div>
        )}
      </div>
    </section>
  );
}
