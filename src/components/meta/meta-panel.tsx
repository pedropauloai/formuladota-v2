// O centro do /meta, o "painel do patch": linha de estado e filtros, os 5 melhores de cada função lado a
// lado (ou de uma função só, em fileira) e a tabela densa embaixo. A coluna da direita fica em meta-side.

import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import type { MetaPageData } from "@/lib/dota/meta/page-data";
import { SINGLE_ROLES, type MetaHeroRow, type MetaView } from "@/lib/dota/meta/view";
import { FaixaTabs, MetaTitle, MinTabs, Notes, PeriodTabs, RoleTabs, SourceFooter, StateLine, pageLocale, roleKey } from "./meta-header";
import { SearchBox } from "./meta-search";
import { HowToRead } from "./meta-side";
import { MetaTable } from "./meta-table";
import { heroPageHref } from "@/lib/dota/hero-meta/slug";
import { Delta, HeroFace, LetterBadge, fmtNum, fmtPct, toneClass } from "./meta-parts";

function top(view: MetaView, count = 5): MetaHeroRow[] {
  return view.rows.filter((r) => !r.belowMin).slice(0, count);
}

// Em tela larga (3440) cada função mostra os 10 primeiros em duas colunas, em vez de sobrar margem.
const WIDE_TOP = 10;

// O herói do cartão é um link para a ficha dele: a linha inteira clareia no mouse e mostra o foco do teclado.
const HERO_LINK =
  "flex h-12 w-full min-w-0 items-center gap-2.5 px-3 outline-none transition-colors hover:bg-bg-elevated/80 focus-visible:bg-bg-elevated/80 focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-gold min-[2600px]:gap-2 min-[2600px]:px-2.5";

async function RoleColumn({ view, role, faixa }: { view: MetaView; role: (typeof SINGLE_ROLES)[number]; faixa: MetaPageData["faixa"] }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  return (
    <section className={cn(panel("neutral"), "flex min-w-0 flex-col")}>
      <header className="flex items-center gap-2 border-b border-border-subtle px-3 py-2">
        <Image src={POSITION_ICON[role]} alt="" width={18} height={18} className="size-[18px] object-contain" aria-hidden />
        <h3 className="truncate font-display-condensed text-xl uppercase leading-none tracking-[0.06em] text-text-display">{t(roleKey(role))}</h3>
      </header>
      <ol className="grid grid-flow-col grid-rows-5 py-1 min-[2600px]:grid-cols-2">
        {top(view, WIDE_TOP).map((r, i) => (
          <li key={r.id} className={cn(i < 5 ? "flex" : "hidden min-[2600px]:flex")}>
            <Link href={heroPageHref(r.name, faixa, role)} aria-label={t("openHero", { hero: r.name })} className={HERO_LINK}>
            <span className="w-3 shrink-0 font-body text-xs tabular-nums text-text-faded min-[2600px]:w-4">{i + 1}</span>
            <HeroFace src={r.face} name="" size={30} heroId={r.id} />
            <span className="flex min-w-0 flex-1 flex-col">
              {/* Na coluna dupla da tela larga o nome quebra em duas linhas em vez de ser cortado. */}
              <span className="truncate font-body text-[0.85rem] font-medium leading-tight text-text-display min-[2600px]:whitespace-normal min-[2600px]:text-[0.8rem]">
                {r.name}
              </span>
              <span className="flex gap-2 font-body text-[0.75rem] leading-tight tabular-nums">
                <span className={cn("font-semibold", toneClass(r.adjustedWinRate, view.mean))} title={t("colAdjusted")}>
                  {fmtPct(r.adjustedWinRate, locale)}
                </span>
                <span className="text-gold" title={t("colPick")}>
                  {fmtPct(r.pick, locale)}
                </span>
              </span>
            </span>
            <LetterBadge letter={r.letter} size="md" className="min-[2600px]:h-6 min-[2600px]:w-6 min-[2600px]:text-lg" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function TopCard({ row, rank, view }: { row: MetaHeroRow; rank: number; view: MetaView }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  return (
    <article className={cn(panel(rank === 1 ? "gold" : "neutral"), "flex items-center gap-3 p-3")}>
      <span className="font-display-condensed text-3xl leading-none text-text-faded">{rank}</span>
      <HeroFace src={row.face} name="" size={44} heroId={row.id} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate font-body text-sm font-semibold text-text-display">{row.name}</p>
        <p className="flex items-center gap-2 font-body text-[0.78rem] tabular-nums">
          <span className={cn("font-semibold", toneClass(row.adjustedWinRate, view.mean))} title={t("colAdjusted")}>
            {fmtPct(row.adjustedWinRate, locale)}
          </span>
          <span className="text-gold" title={t("colPick")}>
            {fmtPct(row.pick, locale)}
          </span>
          <Delta value={row.delta} locale={locale} title={row.delta === null ? undefined : t("colDelta")} />
        </p>
      </div>
      <div className="flex flex-col items-center gap-0.5">
        <LetterBadge letter={row.letter} size="lg" />
        <span className="font-body text-[0.7rem] tabular-nums text-text-faded" title={t("colGrade")}>
          {fmtNum(row.score, locale, 1)}
        </span>
      </div>
    </article>
  );
}

async function BestBlock({ data }: { data: MetaPageData }) {
  const t = await getTranslations("meta");
  if (data.state.role === "all") {
    return (
      <section aria-labelledby="melhores" className="flex flex-col gap-2">
        <h2 id="melhores" className="font-display-condensed text-2xl uppercase leading-none tracking-[0.04em] text-text-display">
          <span className="min-[2600px]:hidden">{t("bestByRole", { count: 5 })}</span>
          <span className="hidden min-[2600px]:inline">{t("bestByRole", { count: WIDE_TOP })}</span>
        </h2>
        <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 xl:grid-cols-5">
          {SINGLE_ROLES.map((role) => (
            <RoleColumn key={role} role={role} view={data.roles[role]} faixa={data.faixa} />
          ))}
        </div>
      </section>
    );
  }
  const rows = top(data.view);
  return (
    <section aria-labelledby="melhores" className="flex flex-col gap-2">
      <h2 id="melhores" className="font-display-condensed text-2xl uppercase leading-none tracking-[0.04em] text-text-display">
        {t("bestInRole", { count: rows.length, role: t(roleKey(data.state.role)) })}
      </h2>
      <div className="grid grid-cols-5 gap-3 max-lg:grid-cols-1">
        {rows.map((r, i) => (
          <Link
            key={r.id}
            href={heroPageHref(r.name, data.faixa, data.state.role)}
            aria-label={t("openHero", { hero: r.name })}
            className="block rounded-sm outline-none transition-[filter] hover:brightness-125 focus-visible:outline-1 focus-visible:outline-gold"
          >
            <TopCard row={r} rank={i + 1} view={data.view} />
          </Link>
        ))}
      </div>
    </section>
  );
}

export async function MetaPanel({ data }: { data: MetaPageData }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  const deltaTitle = data.view.baseline ? t("deltaHelp", { patch: data.view.baseline.patch ?? "" }) : null;
  // pb-36: no fim da rolagem o rodapé fica acima do cartão do canto de baixo (126 px da tela).
  return (
    <div className="flex min-w-0 flex-col gap-5 px-3 pb-24 pt-4 sm:px-6 xl:px-8 xl:pb-36 xl:pt-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <MetaTitle data={data} className="text-3xl sm:text-4xl xl:text-5xl" />
          <StateLine data={data} className="pb-1" />
        </div>
        <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-center xl:gap-x-6 xl:gap-y-2">
          <RoleTabs data={data} />
          <details className="rounded-sm border border-border-subtle bg-bg-deep/35 xl:hidden">
            <summary className="cursor-pointer px-3 py-3 font-body text-sm font-semibold text-text-display">
              {t("filterPeriod")} · {t("filterFaixa")} · {t("filterMin")}
            </summary>
            <div className="flex min-w-0 flex-col gap-3 border-t border-border-subtle px-3 py-3">
              <PeriodTabs data={data} />
              <FaixaTabs state={data.state} current={data.faixa} />
              <MinTabs data={data} />
            </div>
          </details>
          <div className="hidden xl:contents">
            <PeriodTabs data={data} />
            <FaixaTabs state={data.state} current={data.faixa} />
            <MinTabs data={data} />
          </div>
          <SearchBox className="w-full xl:w-56" />
        </div>
        <Notes data={data} />
      </header>
      <MetaTable
        rows={data.view.rows}
        faixa={data.faixa}
        role={data.state.role}
        locale={locale}
        mean={data.view.mean}
        min={data.state.min}
        changeIndex={data.view.patchChangeIndex}
        deltaTitle={deltaTitle}
      />
      <BestBlock data={data} />
      <div className="lg:hidden">
        <HowToRead data={data} id="como-ler-celular" />
      </div>
      <SourceFooter />
    </div>
  );
}
