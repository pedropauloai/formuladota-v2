// O histórico da Liga é a entrada. A PT mantém seus placares em uma lista separada,
// sem misturar partidas da live com o MMR da temporada ou com a conta do visitante.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { History, LineChart, Users } from "lucide-react";
import { pagePreview } from "@/lib/seo";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { cn } from "@/lib/utils";
import { plate, textLink, v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { Link } from "@/i18n/navigation";
import { PartyMatchesSection } from "./party-matches-section";
import { OverlayCard } from "./overlay-card";
import { LigaFeed } from "./liga-feed";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("matchesFeed");
  return pagePreview({ title: t("metaTitle"), description: t("subtitle"), path: "/partidas" });
}

type Filtros = { page?: string; tipo?: string };

export default async function PartidasPage(props: { searchParams: Promise<Filtros> }) {
  const [params, t, flags] = await Promise.all([props.searchParams, getTranslations("matchesFeed"), getFeatureFlags()]);
  const party = params.tipo === "party";
  const number = Number(params.page);
  const page = Number.isInteger(number) && number > 0 && number <= 1_000_000 ? number : 1;

  return (
    <ClientShell currentRoute="/partidas">
      <div className={cn(v2Page, "relative isolate mx-auto w-full max-w-6xl overflow-x-clip px-4 py-6 md:px-8 md:py-10 min-[2600px]:max-w-[1500px]")}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(55%_65%_at_30%_0%,var(--color-brand-primary-glow),transparent_72%)]" />
        <nav aria-label={t("title")} className="mb-6 flex flex-wrap items-center gap-2">
          <Link className={plate({ kind: "tab" })} href="/partidas" aria-current={party ? undefined : "page"}>
            <History size={16} aria-hidden="true" />{t("leagueTab")}
          </Link>
          <Link className={plate({ kind: "tab" })} href="/partidas?tipo=party" aria-current={party ? "page" : undefined}>
            <Users size={16} aria-hidden="true" />{t("partyTab")}
          </Link>
          {flags.minhas_partidas && (
            <Link className={cn(textLink, "sm:ml-auto")} href="/minhas-partidas">
              <LineChart size={16} aria-hidden="true" />{t("accountTab")}
            </Link>
          )}
        </nav>
        {party ? (
          <div className="space-y-8">
            <PartyMatchesSection />
            <OverlayCard />
          </div>
        ) : <LigaFeed page={page} />}
      </div>
    </ClientShell>
  );
}
