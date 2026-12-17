import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { NovidadesView } from "@/components/changelog/novidades-view";
import { getPublishedChangelog } from "@/lib/queries/changelog";
import { pagePreview } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("novidades");
  // A URL é compartilhada; cookie e Accept-Language continuam definindo a tradução.
  return pagePreview({ title: t("metaTitle"), description: t("subtitle"), path: "/novidades" });
}

// /novidades — patch notes públicos do FORMULADOTA (o que mudou, no estilo das
// atualizações do Dota). Fonte: changelog_entries e arquivo editorial. Abrir a página
// zera o badge do sino (mark_changelog_seen, disparado no client).
export default async function NovidadesPage() {
  const entries = await getPublishedChangelog();
  return (
    <ClientShell currentRoute="/novidades" hideRightSidebar>
      <div className="px-4 py-6 sm:px-7 sm:py-9 xl:px-12">
        <NovidadesView entries={entries} />
      </div>
    </ClientShell>
  );
}
