// Dado lento guardado no banco (dota_meta_cache) pelo cron do site: a página só lê (src/lib/dota/meta).
// Os filtros moram na URL, para o link levar o filtro junto.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { pagePreview } from "@/lib/seo";
import { plate, v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { EmptyState } from "@/components/ui/empty-state";
import { loadMetaPage, type MetaPageData } from "@/lib/dota/meta/page-data";
import { parseMetaState, type MetaPageState } from "@/lib/dota/meta/url-state";
import { MetaUiProvider } from "@/components/meta/meta-ui";
import { MetaPanel } from "@/components/meta/meta-panel";
import { HowToRead, MoversCard, ProCard, RightColumn } from "@/components/meta/meta-side";
import { MetaLegacyHash } from "@/components/meta/meta-legacy-hash";
import { HighMmrPanel } from "@/components/meta/high-mmr-panel";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return pagePreview({ title: t("metaTitle"), description: t("metaDescription"), path: "/meta" });
}

// A falha vira "erro" e a página mostra o aviso, em vez de derrubar a tela; faixa sem resumo ainda, "chegando".
async function loadSafe(state: MetaPageState): Promise<MetaPageData | "chegando" | "erro"> {
  try {
    return (await loadMetaPage(state, "imm")) ?? "chegando";
  } catch (err) {
    console.error("[meta] carregar:", err instanceof Error ? err.message : err);
    return "erro";
  }
}

export default async function MetaPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await props.searchParams;
  const highMmr = params.view === "7000";
  const state = { ...parseMetaState(params), faixa: null };
  const [loaded, t] = await Promise.all([loadSafe(state), getTranslations("meta")]);
  const data = typeof loaded === "string" ? null : loaded;
  const right = data && !highMmr ? (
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
          <nav id="meta-medalhas" aria-label={t("views")} className="grid scroll-mt-24 grid-cols-2 gap-2 border-b border-border-subtle px-3 py-2 sm:flex sm:px-6">
            <Link href="/meta" aria-current={!highMmr ? "page" : undefined} className={cn(plate({ kind: "tab", small: true }), "min-h-10")}>
              {t("highMmr.medals")}
            </Link>
            <Link href="/meta?view=7000" aria-current={highMmr ? "page" : undefined} className={cn(plate({ kind: "tab", small: true }), "min-h-10")}>
              {t("verifiedTab")}
            </Link>
          </nav>
          {highMmr ? (
            <div className="pb-24"><HighMmrPanel previousPatch={data?.previousPatch ?? null} /></div>
          ) : (
            <>
              <MetaLegacyHash />
              {data ? <MetaPanel data={data} /> : (
                <div className="px-8 py-10">
                  <EmptyState title={t("error")} icon={<BarChart3 />} principle="random" />
                </div>
              )}
            </>
          )}
        </div>
      </ClientShell>
    </MetaUiProvider>
  );
}
