import { getTranslations } from "next-intl/server";
import { HIGH_MMR_MIN_HERO } from "@/lib/dota/meta/high-mmr";
import type { buildHighMmrPageData } from "@/lib/dota/meta/high-mmr-page-data";
import type { MetaPageState } from "@/lib/dota/meta/url-state";
import { SINGLE_ROLES } from "@/lib/dota/meta/view";
import { RoleColumn } from "./meta-panel";
import { pageLocale, RoleTabs } from "./meta-header";
import { SearchBox } from "./meta-search";
import { MetaTable } from "./meta-table";
import { fmtNum } from "./meta-parts";

export async function ConfirmedMetaPanel({ data, patch, state }: {
  data: ReturnType<typeof buildHighMmrPageData>;
  patch: string | null;
  state: MetaPageState;
}) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  const selected = data?.selected;
  return (
    <div data-meta-source="ranked-7000" className="flex min-w-0 flex-col gap-4 px-3 pb-20 pt-3 sm:px-6 xl:px-8 xl:pb-36 xl:pt-6">
      <header data-meta-7000-count={data?.all.games} data-meta-7000-role-sample={data?.roles["1"]?.games}>
        <h1 className="font-display-condensed text-3xl uppercase leading-none text-text-display sm:text-4xl xl:text-5xl">
          {patch ? t("titlePatch", { patch }) : t("highMmr.title")}
        </h1>
        <p className="mt-1 font-body text-sm text-text-muted">
          {t("highMmr.confirmedScope")}{data && <> · {t("highMmr.matches", { count: data.all.games })}</>}
        </p>
      </header>
      <RoleTabs data={{ state }} />
      {!data ? (
        <p role="status" className="text-sm text-text-muted">{t("highMmr.waiting")}</p>
      ) : (
        <>
          <section data-meta-top-five aria-labelledby="meta-top-by-role" className="flex flex-col gap-2">
            <h2 id="meta-top-by-role" className="font-display-condensed text-xl font-bold uppercase tracking-wide text-text-display">
              {t("bestByRole", { count: 5 })}
            </h2>
            <div className={state.role === "all" ? "grid grid-cols-1 gap-2 min-[365px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5" : "max-w-md"}>
              {(state.role === "all" ? SINGLE_ROLES : [state.role]).map((role) => (
                <RoleColumn key={role} role={role} view={data.roles[role] ?? { rows: [], mean: 50 }} faixa="imm" includeSmall />
              ))}
            </div>
          </section>
          <section id="meta-ranking-completo" aria-labelledby="meta-full-title" className="scroll-mt-24 space-y-2">
            <h2 id="meta-full-title" className="font-display-condensed text-xl font-bold uppercase tracking-wide text-text-display">{t("fullRanking")}</h2>
            {selected?.games ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <SearchBox className="min-w-0 flex-1 xl:max-w-72" />
                  {state.role !== "all" && <p className="text-xs text-text-muted">{t("highMmr.roleGames", { count: selected.games })}</p>}
                </div>
                <MetaTable rows={selected.rows} faixa="imm" role={state.role} min={HIGH_MMR_MIN_HERO} mean={selected.mean}
                  locale={locale} changeIndex={null} showTrend={false} deltaTitle={null} />
              </>
            ) : <p className="text-sm text-text-muted">{t("highMmr.waiting")}</p>}
          </section>
          <p className="text-xs text-text-faded">{t("highMmr.confirmedSource", { min: fmtNum(HIGH_MMR_MIN_HERO, locale) })}</p>
        </>
      )}
    </div>
  );
}
