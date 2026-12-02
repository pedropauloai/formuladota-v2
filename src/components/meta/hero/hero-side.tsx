// A coluna da direita da ficha: o "Como ler". A build do topo fica no alto da aba Build e as partidas do topo na
// aba Partidas, uma vez cada.

import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { CardHeader } from "@/components/client-shell/sidebar-card-header";

export async function HeroHowToRead() {
  const t = await getTranslations("metaHero");
  const b = (chunks: ReactNode) => <strong className="font-semibold text-text-display">{chunks}</strong>;
  return (
    <article className={cn(panel("neutral"), "overflow-hidden")}>
      <CardHeader icon={BookOpen} title={t("howToRead")} />
      <div className="flex flex-col gap-2 px-3 py-3 font-body text-[0.8rem] leading-relaxed text-text-muted">
        <p>{t.rich("readTop", { b })}</p>
        <p>{t.rich("readOrders", { b })}</p>
        <p>{t.rich("readAdjusted", { b })}</p>
        <p>{t.rich("readTime", { b })}</p>
        <p>{t.rich("readWindow", { b })}</p>
      </div>
    </article>
  );
}
