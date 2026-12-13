import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BarChart3 } from "lucide-react";
import { pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { EmptyState } from "@/components/ui/empty-state";
import { HighMmrGuide } from "@/components/meta/hero/high-mmr-guide";
import { currentPatchName } from "@/lib/dota/hero-meta/page-data";
import { loadHighMmrGuide } from "@/lib/dota/hero-meta/high-mmr-guide";
import { heroBySlug, heroNeighbors, heroSlug } from "@/lib/dota/hero-meta/url-state";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ heroi: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const hero = heroBySlug((await props.params).heroi);
  const [t, patch] = await Promise.all([getTranslations("metaHero"), currentPatchName()]);
  if (!hero) return { title: t("notFound") };
  return pagePreview({
    title: t("metaTitle", { hero: hero.name_en, patch: patch ?? "Dota 2" }),
    description: t("metaDescription", { hero: hero.name_en }),
    path: `/meta/${heroSlug(hero.name_en)}`,
  });
}

async function loadSafe(heroId: number, position: number | null, page: number) {
  try {
    return await loadHighMmrGuide(heroId, position, page);
  } catch (err) {
    console.error("[meta] ficha 7.000+:", err instanceof Error ? err.message : err);
    return null;
  }
}

export default async function HeroMetaPage(props: Props) {
  const hero = heroBySlug((await props.params).heroi);
  if (!hero) notFound();
  const slug=heroSlug(hero.name_en);
  const neighbors=heroNeighbors(hero.id);
  const { position, pagina } = await props.searchParams;
  const requestedPosition = typeof position === "string" && /^[1-5]$/.test(position) ? Number(position) : null;
  const candidatePage = typeof pagina === "string" && /^\d{1,10}$/.test(pagina) ? Number(pagina) : 1;
  const page = Math.min(2147483647, Math.max(1, candidatePage));
  const [data, tm] = await Promise.all([loadSafe(hero.id, requestedPosition, page), getTranslations("meta")]);

  return (
    <ClientShell currentRoute="/meta">
      <div data-meta-hero-content={slug} className={cn(v2Page, "overflow-x-clip", hero.id===34 && "[container-type:inline-size]")}>
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 pb-28 pt-4 sm:px-6 lg:px-8 [&:has([data-hero-client])]:pt-0 [&:has([data-fixed-hero])]:pb-0">
          {data ? (
            <HighMmrGuide data={data} hero={hero} slug={slug} neighbors={neighbors} />
          ) : (
            <EmptyState title={tm("error")} icon={<BarChart3 />} principle="random" />
          )}
        </div>
      </div>
    </ClientShell>
  );
}
