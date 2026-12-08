import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { pagePreview } from "@/lib/seo";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { HighMmrPanel } from "@/components/meta/high-mmr-panel";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.highMmr");
  return pagePreview({ title: t("title") + " | FORMULADOTA", description: t("description"), path: "/meta" });
}

export default function MetaPage() {
  return (
    <ClientShell currentRoute="/meta">
      <div className={cn(v2Page, "flex flex-col overflow-x-clip pb-24")}>
        <HighMmrPanel />
      </div>
    </ClientShell>
  );
}
