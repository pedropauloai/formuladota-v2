// Ranking público: só partidas do patch com MMR do lobby confirmado.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { pagePreview } from "@/lib/seo";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { getHighMmr } from "@/lib/dota/meta/high-mmr-server";
import { buildHighMmrPageData } from "@/lib/dota/meta/high-mmr-page-data";
import { DEFAULT_MIN, parseMetaState } from "@/lib/dota/meta/url-state";
import { heroesFromCatalog } from "@/lib/dota/meta/view";
import heroesCatalog from "@/data/dota-heroes.json";
import { MetaUiProvider } from "@/components/meta/meta-ui";
import { ConfirmedMetaPanel } from "@/components/meta/confirmed-meta-panel";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return pagePreview({ title: t("metaTitle"), description: t("metaDescription"), path: "/meta" });
}

export default async function MetaPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await props.searchParams;
  // Links antigos conservam função e busca. Janela e faixa não são oferecidas neste ranking.
  const state = { ...parseMetaState(params), faixa: null, period: "patch" as const, min: DEFAULT_MIN };
  const sample = await getHighMmr().catch(() => null);
  const patch = sample?.patch || null;
  const data = sample && patch ? buildHighMmrPageData(sample, patch, heroesFromCatalog(heroesCatalog), state.role) : null;
  return (
    <MetaUiProvider initialQuery={state.q}>
      <ClientShell currentRoute="/meta">
        <div className={cn(v2Page, "flex flex-col overflow-x-clip")}>
          <ConfirmedMetaPanel data={data} patch={patch} state={state} />
        </div>
      </ClientShell>
    </MetaUiProvider>
  );
}
