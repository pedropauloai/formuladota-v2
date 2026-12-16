// Vitrine pública da Liga: busca demonstrativa, exemplo de balanceamento e regras.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { SITE_URL } from "@/lib/seo";
import { LigaHero } from "@/components/liga/liga-hero";
import { LigaPassos } from "@/components/liga/liga-passos";
import { LigaBalanceamento } from "@/components/liga/liga-balanceamento";
import { LigaMmr } from "@/components/liga/liga-mmr";
import { LigaConduta } from "@/components/liga/liga-conduta";
import { LigaPlacar } from "@/components/liga/liga-placar";
import { LigaPerguntas } from "@/components/liga/liga-fechamento";

export const dynamic = "force-dynamic";

// Como no placar (/partida/historico/[id]): sem imagem aqui, para a do opengraph-image.tsx valer no WhatsApp e no Discord.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("liga");
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title,
    description,
    alternates: { canonical: "/liga" },
    openGraph: { type: "website", siteName: "FORMULADOTA", title, description, url: `${SITE_URL}/liga` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function LigaPage() {
  const conteudo = (
    <div className="space-y-16 md:space-y-20">
      <LigaHero />
      <LigaPassos />
      <LigaBalanceamento />
      <LigaMmr />
      <LigaConduta />
      <LigaPlacar />
      <LigaPerguntas />
    </div>
  );
  return (
    <ClientShell currentRoute="/liga" hideRightSidebar>
      <div className={cn(v2Page, "relative overflow-x-clip pb-24")} data-liga-pagina>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(48%_58%_at_70%_0%,color-mix(in_oklab,var(--color-play-primary)_12%,transparent),transparent_72%),radial-gradient(40%_50%_at_10%_10%,color-mix(in_oklab,var(--color-gold)_10%,transparent),transparent_70%)]"
        />
        {conteudo}
      </div>
    </ClientShell>
  );
}
