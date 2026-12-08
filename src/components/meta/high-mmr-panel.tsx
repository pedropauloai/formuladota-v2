import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, ListFilter } from "lucide-react";
import { cn } from "@/lib/utils";
import { Panel, plate } from "@/components/v2";
import catalog from "@/data/dota-heroes.json";
import { getHighMmr } from "@/lib/dota/meta/high-mmr-server";
import { HIGH_MMR_MIN_HERO, HIGH_MMR_POSITIONS } from "@/lib/dota/meta/high-mmr";
import { HeroFace } from "./meta-parts";
import { HighMmrTable } from "./high-mmr-table";

const heroes = new Map(catalog.map(h => [h.id, h]));
const top = 5;

export async function HighMmrPanel() {
  const [t, meta, format, locale, result] = await Promise.all([
    getTranslations("meta.highMmr"), getTranslations("meta"), getFormatter(), getLocale(),
    getHighMmr().then(sample => ({sample, failed: false})).catch(() => ({sample: null, failed: true})),
  ]);
  const {sample, failed} = result;
  const name = (hero: (typeof catalog)[number]) => locale === "pt" ? hero.name_pt : hero.name_en;
  const positions = HIGH_MMR_POSITIONS.map((p, i) => ({
    label: meta(`role${p}`),
    rows: (sample?.byPosition?.[i] ?? []).filter(r => heroes.has(r.id)),
  }));

  return (
    <section id="meta-7000" aria-labelledby="meta-7000-title" className="scroll-mt-24 space-y-5 px-3 pt-4 sm:space-y-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <h1 id="meta-7000-title" className="font-display-condensed text-4xl font-bold leading-none text-text-display sm:text-5xl">
            {sample?.patch ? meta("titlePatch", {patch: sample.patch}) : t("title")}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-text-muted">
            <span className="font-display text-gold">{t("scope")}</span>
            {sample && <span data-meta-7000-count={sample.total}>{t("matches", {count:sample.total})}</span>}
          </p>
        </div>
        {!!sample?.total && (
          <a href="#meta-ranking" className={cn(plate({kind: "ghost", small: true}), "min-h-10 gap-1.5")}>
            <ArrowDown size={14} aria-hidden="true" /> {meta("fullRanking")}
          </a>
        )}
      </header>

      {failed ? (
        <p role="status" className="text-sm text-text-muted">{meta("error")}</p>
      ) : !sample?.total ? (
        <p className="text-sm text-text-muted">{t("empty")}</p>
      ) : (
        <>
          <section aria-labelledby="meta-7000-top-title" className="space-y-2.5">
            <h2 id="meta-7000-top-title" className="font-display text-lg font-bold text-text-display">
              {meta("bestByRole", {count:top})}
            </h2>
            <p data-meta-7000-role-sample={sample.withPositions ?? 0} className="text-xs text-text-muted">
              {sample.withPositions ? t("roleSample", {count:sample.withPositions}) : t("rolePending")}
            </p>
            <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {positions.map(({label, rows}, i) => (
                <Panel key={label} data-meta-7000-role={i + 1} className="min-w-0 p-2.5">
                  <h3 className="flex items-center gap-1.5 border-b border-border-subtle pb-1.5 font-display text-sm font-bold text-gold">
                    <span aria-hidden="true" className="rounded-sm bg-gold/10 px-1.5 text-xs">{i + 1}</span>
                    {label}
                  </h3>
                  {rows.length ? (
                    <ol className="mt-1">
                      {rows.slice(0, top).map((r, ix) => (
                        <li key={r.id} className="grid min-h-9 grid-cols-[1rem_1.25rem_minmax(0,1fr)_auto] items-center gap-1.5 border-b border-border-subtle/45 py-1 last:border-0">
                          <span aria-hidden="true" className="text-xs tabular-nums text-text-muted">{ix + 1}</span>
                          <HeroFace src={heroes.get(r.id)!.image_icon} name="" size={20} />
                          <span className="min-w-0 break-words text-xs font-semibold leading-tight text-text-display">{name(heroes.get(r.id)!)}</span>
                          <span className="text-xs tabular-nums text-text-muted" aria-label={t("picks", {count:r.picks})}>{format.number(r.picks)}</span>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="py-2 text-xs text-text-muted">{t("roleEmpty")}</p>}
                </Panel>
              ))}
            </div>
          </section>

          <section id="meta-ranking" aria-labelledby="meta-7000-ranking-title" className="scroll-mt-24 space-y-2.5">
            <h2 id="meta-7000-ranking-title" className="flex items-center gap-2 font-display text-lg font-bold text-text-display">
              <ListFilter size={17} className="text-gold" aria-hidden="true" /> {meta("fullRanking")}
            </h2>
            <HighMmrTable rows={sample.rows.filter(r => heroes.has(r.id))} positions={positions} minimum={HIGH_MMR_MIN_HERO} />
          </section>
        </>
      )}
      <details className="rounded-md border border-border-subtle px-3 py-2 text-xs leading-relaxed text-text-muted">
        <summary className="w-fit cursor-pointer font-semibold text-text-body">{t("about")}</summary>
        <p className="mt-2">{t("source")}</p>
        <p>{t("method", {minimum:HIGH_MMR_MIN_HERO})}</p>
        {sample?.at && <p>{t("updated")}: {format.dateTime(new Date(sample.at), {dateStyle:"short", timeStyle:"short", timeZone:"America/Sao_Paulo"})} BRT</p>}
      </details>
    </section>
  );
}
