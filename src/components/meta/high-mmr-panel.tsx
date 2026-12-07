import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, ArrowUpRight, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Panel, plate } from "@/components/v2";
import catalog from "@/data/dota-heroes.json";
import { Link } from "@/i18n/navigation";
import { getHighMmr } from "@/lib/dota/meta/high-mmr-server";
import { HIGH_MMR_EARLY_SAMPLE, HIGH_MMR_MIN_HERO } from "@/lib/dota/meta/high-mmr";

import { HeroFace } from "./meta-parts";

const heroes = new Map(catalog.map(h => [h.id, h]));
const minimum = HIGH_MMR_MIN_HERO;
const historyButton = cn(plate({kind:"ghost", small:true}), "max-w-full whitespace-normal! text-center");

export async function HighMmrPanel({ previousPatch }: { previousPatch: string | null }) {
  const [t, format, locale, sample] = await Promise.all([
    getTranslations("meta.highMmr"), getFormatter(), getLocale(),
    getHighMmr().catch(() => null),
  ]);
  return (
    <section id="meta-7000" aria-labelledby="meta-7000-title" className="scroll-mt-24 px-3 pt-4 sm:px-6">
      <Panel tone="gold" className="space-y-3 p-3 sm:space-y-4 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
          <div className="max-w-3xl space-y-2">
            <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-gold">
              <TrendingUp size={16} aria-hidden="true" /> {t("eyebrow")}
            </p>
            <h2 id="meta-7000-title" className="font-display-condensed text-3xl font-bold leading-none text-text-display sm:text-4xl">{t("title")}</h2>
            <p className="font-body text-sm leading-relaxed text-text-muted">{t("source")}</p>
          </div>
          <a href="#meta-medalhas" className={plate({kind:"ghost",small:true})}>{t("medals")} <ArrowDown className="shrink-0" size={14} aria-hidden="true" /></a>
        </header>
        <dl className="flex flex-wrap gap-2 font-body text-xs text-text-body">
          {sample?.patch && <div className="rounded border border-border-subtle px-2.5 py-1"><dt className="sr-only">{t("patch")}</dt><dd>{t("patch")} {sample.patch}</dd></div>}
          <div className="rounded border border-border-subtle px-2.5 py-1"><dt className="sr-only">{t("sample")}</dt><dd data-meta-7000-count={sample?.total ?? 0}>{t("matches", {count:sample?.total ?? 0})}</dd></div>
          {sample?.mmrMin != null && sample.mmrMax != null && <div className="rounded border border-border-subtle px-2.5 py-1"><dt className="sr-only">{t("coverage")}</dt><dd>{t("observed",{min:format.number(sample.mmrMin),max:format.number(sample.mmrMax)})}</dd></div>}
          {sample?.at && <div className="rounded border border-border-subtle px-2.5 py-1"><dt className="sr-only">{t("updated")}</dt><dd>{t("updated")}: {format.dateTime(new Date(sample.at),{dateStyle:"short",timeStyle:"short",timeZone:"UTC"})} UTC</dd></div>}
        </dl>
        {!sample || sample.total === 0 ? <p className="font-body text-sm text-text-muted">{t("empty")}</p> : (
          <>
            {sample.total < HIGH_MMR_EARLY_SAMPLE && <p className="font-body text-sm text-text-muted" data-meta-7000-early>{t("early")}</p>}
            <ol data-meta-7000-picks className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {sample.rows.filter(r=>heroes.has(r.id)).slice(0,9).map(r=>{
                const hero=heroes.get(r.id)!;
                return (
                  <li key={r.id}>
                    <Link href={`/meta/${hero.slug}`} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded border border-border-subtle bg-bg-deep/50 px-2.5 py-1.5 hover:border-gold focus-visible:outline focus-visible:outline-gold sm:px-3">
                      <HeroFace src={hero.image_icon} name="" size={28} />
                      <span className="min-w-0 flex-1 font-display font-semibold leading-tight text-text-display">{locale==="pt" ? hero.name_pt : hero.name_en}</span>
                      <span className="shrink-0 text-right font-body text-xs tabular-nums text-text-muted">{t("picks",{count:r.picks})}{" · "}{r.picks >= minimum ? t("wins",{rate:format.number(r.wins/r.picks,{style:"percent",maximumFractionDigits:0})}) : t("record",{wins:r.wins,picks:r.picks})}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <p className="font-body text-xs text-text-muted">{t("method",{minimum})}</p>
          </>
        )}
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <h3 className="font-display text-sm font-bold text-text-display">{t("history")}</h3>
          <div className="flex flex-wrap gap-2">
            {previousPatch && (
              <Link href="/meta?period=previous&faixa=imm#meta-medalhas" className={historyButton} data-meta-7000-previous>
                {t("previous",{patch:previousPatch})}
              </Link>
            )}
            <a href="https://dota2protracker.com/patches/7.42a" target="_blank" rel="noopener noreferrer" className={historyButton}>
              <span>{t("reference",{patch:"7.42a"})}</span> <ArrowUpRight size={13} className="shrink-0" aria-hidden="true" />
            </a>
            <a href="https://dota2protracker.com/patches/7.42" target="_blank" rel="noopener noreferrer" className={historyButton}>
              <span>{t("reference",{patch:"7.42"})}</span> <ArrowUpRight size={13} className="shrink-0" aria-hidden="true" />
            </a>
          </div>
          <p className="font-body text-xs text-text-muted">{t("sources")}</p>
        </div>
      </Panel>
    </section>
  );
}
