// A aba Build. Primeiro a build do topo (Divino e Imortal), em qualquer faixa: os itens principais na ordem da
// compra com os iniciais e as botas, a ordem das habilidades das partidas do topo (a mais jogada e a que mais vence)
// e os talentos. Na faixa do topo vêm depois todos os itens por fase; nas outras faixas, a build inteira da faixa
// escolhida. Avisos: patch sem semana inteira, Imortal com a build do par, pouca amostra e dado chegando. Em 3440
// os confrontos resumidos viram a terceira coluna da build da faixa escolhida.

import { AlertTriangle, Info } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { TOP_PAIR, isTopPair, type Faixa } from "@/lib/dota/hero-meta/faixas";
import type { HeroBuild } from "@/lib/dota/hero-meta/assemble";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { heroHref, type HeroPageState } from "@/lib/dota/hero-meta/url-state";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { pageLocale } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { ItemsPanel } from "./hero-build-items";
import { SkillsPanel, TalentsPanel } from "./hero-build-skills";
import { MatchupSummary } from "./hero-matchups";
import { BuildHeading, CorePathPanel } from "./hero-top";

// A faixa ao lado, com mais partidas, para quem caiu numa combinação de pouca amostra.
const NEIGHBOR: Record<Faixa, Faixa> = { imm: "di", di: "la", la: "ca", ca: "la", hg: "ca" };
const GRID = "grid grid-cols-2 gap-4 max-lg:grid-cols-1 min-[2600px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]";

function Note({ warn, children }: { warn?: boolean; children: React.ReactNode }) {
  return (
    <p className={cn("flex items-start gap-2 font-body text-[0.8rem]", warn ? "text-warning" : "text-text-muted")}>
      {warn ? <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Info size={14} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
}

/** Patch sem semana inteira e, no Imortal, a build do par. */
async function WindowNotes({ data }: { data: HeroPageData }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const w = data.window;
  const current = [...data.patches].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0]?.name ?? "";
  const day = (iso: string) => formatMetaDay(iso, locale);
  return (
    <>
      {w?.fallback && <Note warn>{t("buildFallback", { current, patch: w.patch, start: day(w.start), end: day(w.end) })}</Note>}
      {data.faixa === "imm" && <Note>{t("buildPairNote")}</Note>}
    </>
  );
}

/** Pouca amostra: só a maioria e, quando faz sentido, o atalho para a faixa vizinha. */
async function LowNote({ build, data, state, slug, top }: { build: HeroBuild; data: HeroPageData; state: HeroPageState; slug: string; top: boolean }) {
  const [t, labels] = await Promise.all([getTranslations("metaHero"), faixaLabels()]);
  if (!build.low) return null;
  const neighbor = NEIGHBOR[data.faixa];
  const showLink = !top || isTopPair(data.pair);
  return (
    <Note warn>
      {top ? t("topLow", { count: build.matches }) : t("buildLow", { count: build.matches })}{" "}
      {showLink && (
        <Link href={heroHref(slug, { ...state, position: data.position }, { faixa: neighbor })} className="font-semibold text-text-display underline decoration-gold/60 underline-offset-4 hover:decoration-gold">
          {t("buildLowNeighbor", { faixa: labels[neighbor] })}
        </Link>
      )}
    </Note>
  );
}

function SkillsAndTalents({ data, build, withOrders }: { data: HeroPageData; build: HeroBuild; withOrders: boolean }) {
  return (
    <div className={GRID}>
      <SkillsPanel heroId={data.heroId} build={build} orders={withOrders ? data.orders : null} />
      <TalentsPanel heroId={data.heroId} build={build} />
      {data.matchups && (
        <div className="hidden min-[2600px]:block">
          <MatchupSummary data={data} />
        </div>
      )}
    </div>
  );
}

/** A build do topo: na faixa do topo também traz todos os itens por fase (os iniciais e as botas ficam em cima). */
async function TopSection({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const t = await getTranslations("metaHero");
  const own = isTopPair(data.pair);
  const top = data.top;
  return (
    <section className="flex flex-col gap-3" aria-label={t("topTitle")}>
      <BuildHeading title={t("topTitle")} faixa={TOP_PAIR} window={data.window} matches={top?.matches ?? null} />
      <WindowNotes data={data} />
      {!top ? (
        <Note warn={!(own && data.arriving)}>{own && data.arriving ? t("buildArriving") : t("topEmpty")}</Note>
      ) : (
        <>
          <LowNote build={top} data={data} state={state} slug={slug} top />
          <CorePathPanel build={top} />
          {own ? <SkillsAndTalents data={data} build={top} withOrders /> : <TopSkills data={data} build={top} />}
          {own && <ItemsPanel build={top} start={false} />}
        </>
      )}
    </section>
  );
}

/** Na faixa fora do topo, a build do topo leva a ordem das habilidades e os talentos, sem os confrontos da faixa. */
function TopSkills({ data, build }: { data: HeroPageData; build: HeroBuild }) {
  return (
    <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
      <SkillsPanel heroId={data.heroId} build={build} orders={data.orders} />
      <TalentsPanel heroId={data.heroId} build={build} />
    </div>
  );
}

/** A build da faixa escolhida, quando ela não é a do topo. */
async function FaixaSection({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const t = await getTranslations("metaHero");
  const build = data.build;
  return (
    <section className="flex flex-col gap-3 border-t border-border-subtle pt-4" aria-label={t("faixaTitle")}>
      <BuildHeading title={t("faixaTitle")} faixa={data.faixa} window={data.window} matches={build?.matches ?? null} />
      {!build ? (
        <Note warn={!data.arriving}>{data.arriving ? t("buildArriving") : t("buildEmpty")}</Note>
      ) : (
        <>
          <LowNote build={build} data={data} state={state} slug={slug} top={false} />
          <ItemsPanel build={build} />
          <SkillsAndTalents data={data} build={build} withOrders={false} />
        </>
      )}
    </section>
  );
}

export async function BuildTab({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  return (
    <div className="flex flex-col gap-4">
      <TopSection data={data} state={state} slug={slug} />
      {!isTopPair(data.pair) && <FaixaSection data={data} state={state} slug={slug} />}
    </div>
  );
}
