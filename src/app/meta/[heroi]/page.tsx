// /meta/[herói]: a ficha do herói numa faixa de medalha. Abas Build (padrão), Confrontos, Partidas, Mudanças do
// patch e Tendência; na coluna da direita, a Build do PPA com o botão de jogar com ele, as vitórias recentes do topo
// e o "Como ler". O dado vem do banco (o cron busca na STRATZ): a página nunca chama a STRATZ.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { pagePreview } from "@/lib/seo";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { EmptyState } from "@/components/ui/empty-state";
import { currentPatchName, loadHeroPage, type HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { heroBySlug, heroSlug, parseHeroState, type CatalogHero, type HeroPageState } from "@/lib/dota/hero-meta/url-state";
import { viewerFaixa } from "@/lib/dota/hero-meta/viewer-faixa";
import { RightColumn } from "@/components/meta/meta-side";
import { HeroHeader, HeroTabs } from "@/components/meta/hero/hero-header";
import { BuildTab } from "@/components/meta/hero/hero-build";
import { MatchupsTab } from "@/components/meta/hero/hero-matchups";
import { MatchesTab } from "@/components/meta/hero/hero-matches";
import { PatchTab, TrendTab } from "@/components/meta/hero/hero-patch-trend";
import { HeroHowToRead, PpaCard, RecentCard } from "@/components/meta/hero/hero-side";
import { HeroCredit } from "@/components/meta/hero/hero-credit";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ heroi: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const hero = heroBySlug((await props.params).heroi);
  const [t, patch] = await Promise.all([getTranslations("metaHero"), currentPatchName()]);
  if (!hero) return { title: t("notFound") };
  const slug = heroSlug(hero.name_en);
  return pagePreview({
    title: t("metaTitle", { hero: hero.name_en, patch: patch ?? "Dota 2" }),
    description: t("metaDescription", { hero: hero.name_en }),
    path: `/meta/${slug}`,
  });
}

// A falha vira null e a página mostra o aviso, em vez de derrubar a tela.
async function loadSafe(hero: CatalogHero, state: HeroPageState): Promise<HeroPageData | null> {
  try {
    return await loadHeroPage(hero.id, state, state.faixa ?? (await viewerFaixa()));
  } catch (err) {
    console.error("[meta] ficha do herói:", err instanceof Error ? err.message : err);
    return null;
  }
}

function Tab({ data, state, slug, hero }: { data: HeroPageData; state: HeroPageState; slug: string; hero: CatalogHero }) {
  if (state.tab === "confrontos") return <MatchupsTab data={data} heroName={hero.name_en} />;
  if (state.tab === "partidas") return <MatchesTab data={data} />;
  if (state.tab === "patch") return <PatchTab data={data} heroName={hero.name_en} />;
  if (state.tab === "tendencia") return <TrendTab data={data} heroName={hero.name_en} />;
  return <BuildTab data={data} state={state} slug={slug} />;
}

export default async function HeroMetaPage(props: Props) {
  const hero = heroBySlug((await props.params).heroi);
  if (!hero) notFound();
  const slug = heroSlug(hero.name_en);
  const state = parseHeroState(await props.searchParams);
  const [data, tm] = await Promise.all([loadSafe(hero, state), getTranslations("meta")]);
  const right = data ? (
    <RightColumn>
      <PpaCard data={data} heroName={hero.name_en} />
      <RecentCard data={data} />
      <HeroHowToRead />
    </RightColumn>
  ) : undefined;
  return (
    <ClientShell currentRoute="/meta" rightSidebar={right} wideRightSidebar>
      <div className={cn(v2Page, "overflow-x-clip")}>
        {data ? (
          <div className="flex flex-col gap-4 px-8 pb-36 pt-5">
            <HeroHeader hero={hero} data={data} state={state} slug={slug} />
            <HeroTabs data={data} state={state} slug={slug} />
            <Tab data={data} state={state} slug={slug} hero={hero} />
            <HeroCredit data={data} />
          </div>
        ) : (
          <div className="px-8 py-10">
            <EmptyState title={tm("error")} icon={<BarChart3 />} principle="random" />
          </div>
        )}
      </div>
    </ClientShell>
  );
}
