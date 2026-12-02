// Confrontos: Difícil contra, Fácil contra e Bom com, cada linha com o retrato, as partidas à vista, a vantagem
// ajustada e a rota contra o oponente (quando a função bate e tem amostra). Só par com amostra entra (a regra
// está na nota embaixo). O resumo (5 difíceis e 5 fáceis) vira a terceira coluna da Build em 3440.

import Image from "next/image";
import { getTranslations } from "next-intl/server";
import heroesCatalog from "@/data/dota-heroes.json";
import { cn } from "@/lib/utils";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { panel } from "@/components/v2";
import type { MatchupRow } from "@/lib/dota/hero-meta/matchups";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { fmtDelta, fmtNum, fmtPct } from "../meta-parts";
import { pageLocale } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { PanelTitle } from "./hero-parts";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;
const HEROES = new Map((heroesCatalog as Array<{ id: number; name_en: string; image_icon: string }>).map((h) => [h.id, h]));
const SUMMARY_ROWS = 5;

function LaneBar({ row, t, locale }: { row: MatchupRow; t: T; locale: string }) {
  const lane = row.lane;
  if (!lane) return <span className="text-text-faded">-</span>;
  const pct = (v: number) => fmtPct(v * 100, locale, 0);
  return (
    <span className="flex flex-col gap-0.5" title={t("lane", { win: pct(lane.win), draw: pct(lane.draw), loss: pct(lane.loss) })}>
      <span className="flex h-1.5 w-20 overflow-hidden rounded-full bg-bg-deep" aria-hidden="true">
        <span className="bg-success" style={{ width: `${lane.win * 100}%` }} />
        <span className="bg-text-faded/50" style={{ width: `${lane.draw * 100}%` }} />
        <span className="bg-brand-text" style={{ width: `${lane.loss * 100}%` }} />
      </span>
      <span className="font-body text-[0.65rem] tabular-nums text-text-faded">{t("lane", { win: pct(lane.win), draw: pct(lane.draw), loss: pct(lane.loss) })}</span>
    </span>
  );
}

function MatchupList({ title, rows, t, locale, showLane }: { title: string; rows: MatchupRow[]; t: T; locale: string; showLane: boolean }) {
  return (
    <section className={cn(panel("neutral"), "flex min-w-0 flex-col")}>
      <PanelTitle as="h3">{title}</PanelTitle>
      {rows.length === 0 ? (
        <p className="px-3 py-3 font-body text-sm text-text-muted">{t("matchupsEmpty")}</p>
      ) : (
        <ul className="flex flex-col py-1">
          {rows.map((r) => {
            const hero = HEROES.get(r.heroId);
            return (
              <li key={r.heroId} className="flex items-center gap-2.5 px-3 py-1.5">
                {hero && (
                  <span {...dicaHeroi(r.heroId)} className="shrink-0 rounded-sm">
                    <Image src={hero.image_icon} alt="" width={26} height={26} className="size-[26px] rounded-sm object-cover" />
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-body text-[0.85rem] font-medium text-text-display">{hero?.name_en ?? r.heroId}</span>
                  <span className="font-body text-[0.7rem] tabular-nums text-text-faded">{t("ofMatches", { value: fmtNum(r.matches, locale) })}</span>
                </span>
                {showLane && <LaneBar row={r} t={t} locale={locale} />}
                <span className={cn("w-14 text-right font-display-condensed text-xl leading-none tabular-nums", r.advantage >= 0 ? "text-success" : "text-brand-text")}>
                  {fmtDelta(r.advantage, locale)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export async function MatchupsTab({ data, heroName }: { data: HeroPageData; heroName: string }) {
  const [t, locale, labels] = await Promise.all([getTranslations("metaHero"), pageLocale(), faixaLabels()]);
  const m = data.matchups;
  const w = data.window;
  if (!m || !w) return <p className="font-body text-sm text-text-muted">{t("matchupsEmpty")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-body text-[0.8rem] text-text-body">
        {t("matchupsWindow", { start: formatMetaDay(w.start, locale), end: formatMetaDay(w.end, locale), patch: w.patch, faixa: labels[data.pair] })}
      </p>
      <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
        <MatchupList title={t("matchupsHard")} rows={m.hard} t={t} locale={locale} showLane />
        <MatchupList title={t("matchupsEasy")} rows={m.easy} t={t} locale={locale} showLane />
        <MatchupList title={t("matchupsWith")} rows={m.with} t={t} locale={locale} showLane={false} />
      </div>
      <p className="font-body text-xs text-text-faded">{t("matchupsNote", { min: fmtNum(m.minimum, locale), hero: heroName })}</p>
    </div>
  );
}

/** Os 5 confrontos mais difíceis e os 5 mais fáceis, sem a rota: a terceira coluna da Build em 3440. */
export async function MatchupSummary({ data }: { data: HeroPageData }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  if (!data.matchups) return null;
  return (
    <div className="flex flex-col gap-4">
      <MatchupList title={t("matchupsHard")} rows={data.matchups.hard.slice(0, SUMMARY_ROWS)} t={t} locale={locale} showLane={false} />
      <MatchupList title={t("matchupsEasy")} rows={data.matchups.easy.slice(0, SUMMARY_ROWS)} t={t} locale={locale} showLane={false} />
    </div>
  );
}
