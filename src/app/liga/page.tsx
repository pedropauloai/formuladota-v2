// /liga: como vai funcionar a liga grátis e 24 horas do FORMULADOTA (decisões do PPA de 02/12/2026), para mais gente
// votar Sim na enquete (meta de 50). Primeira dobra com o voto, quem quer jogar e a tela real de partida encontrada;
// depois os passos da partida, o balanceamento vivo, o MMR, a conduta, o placar, a lista inteira e as perguntas.
// Aberta a todos, fora das abas da liga (a busca continua pausada pela fila_competitiva). Sem a flag enquete_liga, a
// página explica a liga e o voto some. A imagem de prévia mora em opengraph-image.tsx, ao lado.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { lerEnqueteComLista } from "@/lib/enquete/server";
import { SITE_URL } from "@/lib/seo";
import { EnqueteLigaProvider } from "@/components/liga/enquete-liga-provider";
import { LigaHero } from "@/components/liga/liga-hero";
import { LigaPassos } from "@/components/liga/liga-passos";
import { LigaBalanceamento } from "@/components/liga/liga-balanceamento";
import { LigaMmr } from "@/components/liga/liga-mmr";
import { LigaConduta } from "@/components/liga/liga-conduta";
import { LigaPlacar } from "@/components/liga/liga-placar";
import { LigaChamadaFinal, LigaPerguntas, LigaQuemQuerJogar } from "@/components/liga/liga-fechamento";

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

export default async function LigaPage() {
  const flags = await getFeatureFlags();
  // Admin vê a página como o jogador: Talvez e Não ficam no card da coluna e no registro do admin.
  const enquete = flags.enquete_liga ? await lerEnqueteComLista(false) : null;
  const conteudo = (
    <div className="space-y-16 md:space-y-20">
      <LigaHero comEnquete={enquete !== null} />
      <LigaPassos />
      <LigaBalanceamento />
      <LigaMmr />
      <LigaConduta />
      <LigaPlacar />
      {enquete && <LigaQuemQuerJogar />}
      <LigaPerguntas />
      {enquete && <LigaChamadaFinal />}
    </div>
  );
  return (
    <ClientShell currentRoute="/liga" hideRightSidebar>
      <div className={cn(v2Page, "relative overflow-x-clip pb-24")} data-liga-pagina>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(48%_58%_at_70%_0%,color-mix(in_oklab,var(--color-play-primary)_12%,transparent),transparent_72%),radial-gradient(40%_50%_at_10%_10%,color-mix(in_oklab,var(--color-gold)_10%,transparent),transparent_70%)]"
        />
        {enquete ? <EnqueteLigaProvider inicial={enquete}>{conteudo}</EnqueteLigaProvider> : conteudo}
      </div>
    </ClientShell>
  );
}
