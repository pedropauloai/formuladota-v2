// O topo da ficha, no formato da tela do herói do cliente: retrato, nome, atributo e complexidade, as funções
// como abas (vitória e partidas na faixa), a faixa e, à direita, os números da lista na função escolhida. Depois,
// as cinco abas da ficha. Server Components: tudo é link, o estado mora na URL.

import Image from "next/image";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { panel, plate } from "@/components/v2";
import { ATTR_ICON_URL, POSITION_ICON } from "@/lib/dota/hero-assets";
import { FAIXAS } from "@/lib/dota/hero-meta/faixas";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { HERO_TABS, heroHref, type CatalogHero, type HeroPageState, type HeroTab } from "@/lib/dota/hero-meta/url-state";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { metaHref, parseMetaState } from "@/lib/dota/meta/url-state";
import { LetterBadge, fmtNum, fmtPct } from "../meta-parts";
import { pageLocale, roleKey } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { FaixaMedals } from "../faixa-medals";
import { FichaNaBusca, FotoDaTroca, NomeDaTroca } from "./hero-troca";

const TAB_KEY: Record<HeroTab, "tabBuild" | "tabMatchups" | "tabMatches" | "tabPatch" | "tabTrend"> = {
  build: "tabBuild",
  confrontos: "tabMatchups",
  partidas: "tabMatches",
  patch: "tabPatch",
  tendencia: "tabTrend",
};

const attrOf = (a: string): keyof typeof ATTR_ICON_URL => (a === "str" || a === "agi" || a === "int" ? a : "uni");

function Complexity({ level, label }: { level: number; label: string }) {
  return (
    <span className="flex items-center gap-1.5" title={label}>
      <span className="sr-only">{`${label}: ${level}/3`}</span>
      {[1, 2, 3].map((n) => (
        <span key={n} aria-hidden="true" className={cn("size-2 rotate-45 rounded-[1px]", n <= level ? "bg-gold" : "border border-white/25")} />
      ))}
    </span>
  );
}

async function PositionTabs({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const [t, tm, locale] = await Promise.all([getTranslations("metaHero"), getTranslations("meta"), pageLocale()]);
  if (!data.positions) return null;
  return (
    <nav aria-label={tm("filterRole")} className="flex flex-wrap gap-1.5">
      {data.positions.map((p) => {
        const role = String(p.position) as "1" | "2" | "3" | "4" | "5";
        const body = (
          <>
            <Image src={POSITION_ICON[role]} alt="" width={18} height={18} className="size-[18px] object-contain" aria-hidden />
            <span>{tm(roleKey(role))}</span>
            <span className="font-body text-xs font-medium normal-case tracking-normal text-text-muted tabular-nums">
              {p.adjustedWinRate !== null ? `${fmtPct(p.adjustedWinRate, locale)} · ` : ""}
              {fmtNum(p.matches, locale)}
            </span>
          </>
        );
        const cls = cn(plate({ kind: "tab", small: true }), "min-h-9 gap-2 px-3 text-base", !p.main && "opacity-60");
        if (!p.open && p.position !== data.position) {
          return (
            <span key={role} title={t("positionClosed")} aria-disabled="true" className={cn(cls, "cursor-not-allowed opacity-40")}>
              {body}
            </span>
          );
        }
        return (
          <Link key={role} href={heroHref(slug, state, { position: p.position })} aria-current={p.position === data.position ? "page" : undefined} className={cls}>
            {body}
          </Link>
        );
      })}
    </nav>
  );
}

async function FaixaTabs({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const [tm, labels] = await Promise.all([getTranslations("meta"), faixaLabels()]);
  return (
    <nav aria-label={tm("filterFaixa")} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 font-body text-xs font-semibold text-text-faded">{tm("filterFaixa")}</span>
      {FAIXAS.map((faixa) => (
        <Link
          key={faixa}
          href={heroHref(slug, { ...state, position: data.position }, { faixa })}
          aria-current={data.faixa === faixa ? "page" : undefined}
          className={cn(plate({ kind: "tab", small: true }), "min-h-9 gap-2 pl-2 pr-3 text-base")}
        >
          <FaixaMedals faixa={faixa} />
          {labels[faixa]}
        </Link>
      ))}
    </nav>
  );
}

async function HeadlineStats({ data }: { data: HeroPageData }) {
  const [tm, locale] = await Promise.all([getTranslations("meta"), pageLocale()]);
  const p = data.positions?.find((x) => x.position === data.position);
  if (!p) return null;
  const stat = (label: string, value: string, tone = "text-gold") => (
    <div className="flex flex-col items-end gap-1">
      <span className="font-display-condensed text-4xl leading-none tabular-nums text-text-display">
        <span className={tone}>{value}</span>
      </span>
      <span className="font-body text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-faded">{label}</span>
    </div>
  );
  return (
    <div className="flex items-end gap-6">
      {p.letter && p.score !== null && (
        <div className="flex items-center gap-2">
          <LetterBadge letter={p.letter} size="lg" />
          {stat(tm("colGrade"), fmtNum(p.score, locale, 1), "text-text-display")}
        </div>
      )}
      {p.adjustedWinRate !== null && stat(tm("colAdjusted"), fmtPct(p.adjustedWinRate, locale))}
      {stat(tm("colPick"), fmtPct(p.pick, locale))}
      {stat(tm("colMatches"), fmtNum(p.matches, locale), "text-text-display")}
    </div>
  );
}

export async function HeroHeader({ hero, data, state, slug }: { hero: CatalogHero; data: HeroPageData; state: HeroPageState; slug: string }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const back = metaHref(parseMetaState({}), { faixa: data.faixa });
  return (
    <header className="flex flex-col gap-3">
      <Link href={back} className="inline-flex w-fit items-center gap-1 font-body text-xs font-semibold uppercase tracking-[0.08em] text-text-faded hover:text-text-display">
        <ChevronLeft size={14} aria-hidden="true" />
        {t("back")}
      </Link>
      {/* A faixa, com as medalhas, ocupa a largura toda embaixo: na coluna do meio ela quebrava em três linhas. */}
      <div className={cn(panel("neutral"), "flex flex-col gap-4 p-4")}>
        <FichaNaBusca heroId={hero.id} troca={{ faixa: data.faixa, position: data.position, tab: state.tab, funcoes: data.rolesByHero ?? {} }} />
        <div className="flex flex-wrap items-center gap-5">
          {/* Nome e foto abrem a busca filtrada em heróis: a troca mantém faixa, aba e função (hero-troca.tsx). */}
          <FotoDaTroca>
            <Image src={hero.image_full} alt="" width={224} height={126} unoptimized priority className="h-[126px] w-[224px] shrink-0 rounded-sm object-cover ring-1 ring-white/10" />
          </FotoDaTroca>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 {...dicaHeroi(hero.id)} className="font-display-condensed text-5xl uppercase leading-none tracking-[0.02em] text-text-display">
                <NomeDaTroca nome={hero.name_en} />
              </h1>
              <Image src={ATTR_ICON_URL[attrOf(hero.primary_attr)]} alt="" width={22} height={22} unoptimized className="size-[22px]" />
              <Complexity level={hero.complexity} label={t("complexity")} />
            </div>
            <PositionTabs data={data} state={state} slug={slug} />
          </div>
          <HeadlineStats data={data} />
        </div>
        <FaixaTabs data={data} state={state} slug={slug} />
      </div>
      {data.period && (
        <p className="font-body text-[0.8rem] text-text-muted">
          {t("headerPeriod", {
            start: formatMetaDay(data.period.start, locale),
            end: formatMetaDay(data.period.end, locale),
            patch: data.period.patch ?? "",
          })}
        </p>
      )}
    </header>
  );
}

export async function HeroTabs({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const t = await getTranslations("metaHero");
  return (
    <nav aria-label={t("tabsLabel")} className="flex flex-wrap gap-1.5 border-b border-border-subtle pb-3">
      {HERO_TABS.map((tab) => (
        <Link
          key={tab}
          href={heroHref(slug, { ...state, position: data.position, faixa: data.faixa }, { tab })}
          aria-current={state.tab === tab ? "page" : undefined}
          className={cn(plate({ kind: "tab" }), "min-h-10 px-4 text-lg")}
        >
          {t(TAB_KEY[tab])}
        </Link>
      ))}
    </nav>
  );
}
