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
import { MetaTitle, MinTabs, Notes, PeriodTabs, RoleTabs, SourceFooter, StateLine, pageLocale, roleKey } from "./meta-header";
import { SearchBox } from "./meta-search";
import { HowToRead } from "./meta-side";
import { HighMmrPanel } from "./high-mmr-panel";
import { MetaTable } from "./meta-table";
import { heroPageHref } from "@/lib/dota/hero-meta/slug";
import { HeroFace, LetterBadge, fmtPct, toneClass } from "./meta-parts";

function top(view: Pick<MetaView, "rows">, count = 5): MetaHeroRow[] {
  return view.rows.filter((r) => !r.belowMin).slice(0, count);
}

// Ao navegar por teclado, mantenha a ficha e sua dica acima de Buscar Partida e da placa de visitante.
const FOCO_DOS_HEROIS = "[&_:is(a,[tabindex])]:scroll-mb-20 sm:[&_:is(a,[tabindex])]:scroll-mb-36";

export async function RoleColumn({ view, role, faixa, includeSmall = false }: { view: Pick<MetaView, "rows" | "mean">; role: (typeof SINGLE_ROLES)[number]; faixa: MetaPageData["faixa"]; includeSmall?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  const rows = includeSmall ? view.rows.slice(0, 5) : top(view);
  return (
    <section data-meta-top-role={role} aria-labelledby={`meta-top-role-${role}`} className={cn(panel("neutral"), "min-w-0 overflow-hidden", FOCO_DOS_HEROIS)}>
      <header className="flex items-center gap-2 border-b border-border-subtle bg-bg-elevated/50 px-2.5 py-2 sm:px-3">
        <Image src={POSITION_ICON[role]} alt="" width={18} height={18} className="size-[18px] shrink-0 object-contain" aria-hidden />
        <h3 id={`meta-top-role-${role}`} className="font-display-condensed text-base font-bold uppercase leading-none tracking-wide text-text-display sm:text-lg">{t(roleKey(role))}</h3>
      </header>
      <ol className="divide-y divide-border-subtle">
        {rows.map((row, index) => (
          <li key={row.id}>
            <Link
              href={heroPageHref(row.name, faixa, role)}
              aria-label={t("openHero", { hero: row.name })}
              className="flex min-h-11 min-w-0 items-center gap-1.5 px-2 text-left outline-none hover:bg-bg-elevated/80 focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-gold sm:gap-2 sm:px-3"
            >
              <span className={cn("w-3 shrink-0 text-center font-body text-xs tabular-nums", index === 0 ? "font-bold text-gold" : "text-text-faded")}>{index + 1}</span>
              <HeroFace src={row.face} name="" size={25} heroId={row.id} />
              <span className="min-w-0 flex-1 py-1">
                <span className="block break-words font-body text-xs font-semibold leading-tight text-text-display">{row.name}</span>
                <span className={cn("block text-[0.6875rem] leading-tight tabular-nums", toneClass(row.adjustedWinRate, view.mean))} title={t("colAdjusted")}>{fmtPct(row.adjustedWinRate, locale)}</span>
              </span>
              <LetterBadge letter={row.letter} size="sm" />
            </Link>
          </li>
        ))}
        {rows.length === 0 && <li className="px-3 py-3 font-body text-xs text-text-muted">{t("noMatch")}</li>}
      </ol>
    </section>
  );
}

async function BestBlock({ data }: { data: MetaPageData }) {
  const t = await getTranslations("meta");
  const role = data.state.role;
  return (
    <section data-meta-top-five aria-labelledby="melhores" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="melhores" className="font-display-condensed text-xl font-bold uppercase leading-none tracking-wide text-text-display sm:text-2xl">
          {role === "all" ? t("bestByRole", { count: 5 }) : t("bestInRole", { count: top(data.view).length, role: t(roleKey(role)) })}
        </h2>
        <a href="#meta-ranking-completo" className="font-body text-xs font-semibold text-gold underline-offset-4 hover:underline">{t("fullRanking")}</a>
      </div>
      <div className={role === "all" ? "grid grid-cols-1 gap-2 min-[365px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5" : "max-w-md"}>
        {role === "all" ? SINGLE_ROLES.map((position) => (
          <RoleColumn key={position} role={position} view={data.roles[position]} faixa={data.faixa} />
        )) : <RoleColumn role={role} view={data.view} faixa={data.faixa} />}
      </div>
    </section>
  );
}

export async function MetaPanel({ data }: { data: MetaPageData }) {
  const [t, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  const deltaTitle = data.view.baseline ? t("deltaHelp", { patch: data.view.baseline.patch ?? "" }) : null;
  // pb-36: no fim da rolagem o rodapé fica acima do cartão do canto de baixo (126 px da tela).
  return (
    <div className="flex min-w-0 flex-col gap-3 px-3 pb-8 pt-3 sm:px-6 xl:px-8 xl:pb-36 xl:pt-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <MetaTitle data={data} className="text-3xl sm:text-4xl xl:text-5xl" />
          <StateLine data={data} className="pb-1" />
        </div>
        <PeriodTabs data={data} />
        <HighMmrPanel period={data.view.period} />
      </header>
      <BestBlock data={data} />
      <section id="meta-ranking-completo" className="scroll-mt-24 space-y-2 pt-2" aria-labelledby="meta-full-title">
        <h2 id="meta-full-title" className="font-display-condensed text-xl font-bold uppercase tracking-wide text-text-display">{t("fullRanking")}</h2>
        <RoleTabs data={data} />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SearchBox className="min-w-0 flex-1 xl:max-w-72" />
          <details className="min-w-0 rounded-sm border border-border-subtle bg-bg-deep/35">
            <summary className="cursor-pointer px-2 py-2.5 font-body text-xs font-semibold text-text-muted">{t("filterMin")}</summary>
            <div className="px-2 pb-2"><MinTabs data={data} /></div>
          </details>
        </div>
        <Notes data={data} />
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
      </section>
      <div className="lg:hidden">
        <HowToRead data={data} id="como-ler-celular" />
      </div>
      <SourceFooter />
    </div>
  );
}
