// /meta: o painel do patch numa faixa de medalha (o visitante vê o Imortal; quem está logado, a faixa da
// própria medalha). Os 5 melhores de cada função, a tabela com vitória, vitória ajustada, escolha, nota com
// letra, variação contra o fim do patch anterior e os últimos 14 dias, e na coluna da direita o profissional,
// quem subiu e caiu e o "Como ler". A linha e o cartão do herói abrem a ficha dele (/meta/[herói]).
//
// Dado lento guardado no banco (dota_meta_cache) pelo cron do site: a página só lê (src/lib/dota/meta).
// Os filtros moram na URL, para o link levar o filtro junto.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { pagePreview } from "@/lib/seo";
import { plate, v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { EmptyState } from "@/components/ui/empty-state";
import { loadMetaPage, type MetaPageData } from "@/lib/dota/meta/page-data";
import type { Faixa } from "@/lib/dota/hero-meta/faixas";
import { viewerFaixa } from "@/lib/dota/hero-meta/viewer-faixa";
import { parseMetaState, type MetaPageState } from "@/lib/dota/meta/url-state";
import { MetaUiProvider } from "@/components/meta/meta-ui";
import { MetaPanel } from "@/components/meta/meta-panel";
import { HowToRead, MoversCard, ProCard, RightColumn } from "@/components/meta/meta-side";
import { FaixaArriving } from "@/components/meta/meta-header";
import { HighMmrPanel } from "@/components/meta/high-mmr-panel";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return pagePreview({ title: t("metaTitle"), description: t("metaDescription"), path: "/meta" });
}

// A falha vira "erro" e a página mostra o aviso, em vez de derrubar a tela; faixa sem resumo ainda, "chegando".
async function loadSafe(state: MetaPageState, faixa: Faixa): Promise<MetaPageData | "chegando" | "erro"> {
  try {
    return (await loadMetaPage(state, faixa)) ?? "chegando";
  } catch (err) {
    console.error("[meta] carregar:", err instanceof Error ? err.message : err);
    return "erro";
  }
}

export default async function MetaPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const state = parseMetaState(await props.searchParams);
  const faixa = state.faixa ?? (await viewerFaixa());
  const [loaded, t] = await Promise.all([loadSafe(state, faixa), getTranslations("meta")]);
  const data = typeof loaded === "string" ? null : loaded;
  const right = data ? (
    <RightColumn>
      <ProCard data={data} />
      <MoversCard data={data} />
      <HowToRead data={data} />
    </RightColumn>
  ) : undefined;
  return (
    <MetaUiProvider initialQuery={state.q}>
      <ClientShell currentRoute="/meta" rightSidebar={right} wideRightSidebar>
        <div className={cn(v2Page, "flex flex-col overflow-x-clip")}>
          <div id="meta-medalhas" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-2 px-3 pt-5 sm:px-6">
            <a href="#meta-7000" className={cn(plate({ kind: "ghost", small: true }), "order-1 text-xs xl:hidden")}>{t("highMmr.title")}</a>
            <h2 className="font-display-condensed text-2xl font-bold text-text-display">{t("highMmr.medals")}</h2>
          </div>
          {data ? (
            <MetaPanel data={data} />
          ) : loaded === "chegando" ? (
            <FaixaArriving state={state} faixa={faixa} />
          ) : (
            <div className="px-8 py-10">
              <EmptyState title={t("error")} icon={<BarChart3 />} principle="random" />
            </div>
          )}
          <div className="pb-24 xl:-order-1 xl:pb-0">
            <HighMmrPanel previousPatch={data?.previousPatch ?? null} />
          </div>
        </div>
      </ClientShell>
    </MetaUiProvider>
  );
}
