// Placar pós-jogo completo de uma partida (estilo OpenDota, com abas), no design 2.0. Rota pública: match_players
// tem leitura pública, coerente com a cultura anti-anonimato. Tudo é montado no servidor; o navegador só troca de
// aba (e cuida dos painéis com mouse e estado).
//
// A URL é o dota_match_id. Partida do site (lobby, com MMR): site-match.ts. Partida com a galera
// (party_participacoes) não tem match_details: o placar sai do cache do OpenDota que o cron guarda, sem MMR
// (party-scoreboard-page.tsx).

import type { Metadata } from "next";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPartyScoreboard } from "@/lib/dota/party-scoreboard-server";
import { timelineLabFor } from "@/lib/dota/timeline/lab-server";
import { PartyScoreboardPage } from "./party-scoreboard-page";
import { SiteMatchPage } from "./site-match-page";
import { loadSiteMatch } from "./site-match";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * match_details é pública e tem o dota_match_id: resolve o ID da Valve (a URL) para o match_id interno. A tabela
 * matches tem RLS restrita e não serve ao público. null = não é partida do site (pode ser com a galera).
 * Fica no cache da requisição: a metadata e a página resolvem uma vez só.
 */
const siteMatchUuid = cache(async (id: string): Promise<string | null> => {
  // Aceita o UUID interno como reserva.
  if (UUID_RE.test(id)) return id;
  const supabase = await createClient();
  // Cast: tabela de uma migration posterior aos tipos gerados (069).
  const md = supabase.from("match_details" as never) as unknown as {
    select: (q: string) => {
      eq: (c: string, v: string) => {
        maybeSingle: () => PromiseLike<{ data: { match_id?: string } | null }>;
      };
    };
  };
  const { data } = await md.select("match_id").eq("dota_match_id", id).maybeSingle();
  return data?.match_id ?? null;
});

// O título e a descrição do link no Discord e nas redes; a imagem vem do opengraph-image.tsx ao lado.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("scoreboard");
  const title = t("histMetaTitle", { id });
  const isSiteMatch = (await siteMatchUuid(id)) !== null;
  const description = isSiteMatch ? t("histMetaDescription") : t("histPartyMetaDescription");
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HistoricoPartidaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  // A linha do tempo em teste: só o admin vê a barra das versões e só ele abre ?linha=a, b ou c.
  const lab = await timelineLabFor((await searchParams).linha);
  const matchUuid = await siteMatchUuid(id);
  if (!matchUuid) {
    // Partida com a galera: o placar sai do cache do OpenDota. ID que não é de partida nenhuma dá 404.
    const party = await loadPartyScoreboard(id);
    if (!party) notFound();
    return <PartyScoreboardPage id={id} result={party} lab={lab} />;
  }
  const t = await getTranslations("scoreboard");
  const match = await loadSiteMatch(matchUuid, id, t("colPlayer"), lab.variant !== null);
  if (!match) notFound();
  return <SiteMatchPage id={id} match={match} lab={lab} />;
}
