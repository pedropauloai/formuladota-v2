// Página dedicada de replay: /partida/historico/<id>/replay?t=<s>&heroi=<0-9>
// O replay NÃO fica mais numa aba da partida. A página da partida fica com o
// resumo (Relatório, placar) e o CTA "Assistir replay" no topo.
//
// A resolução do <id> é a mesma da página da partida (page.tsx ao lado):
// partida do site (lobby, com MMR) → loadSiteMatch; partida com a galera →
// loadPartyScoreboard; ranked importada → loadRankedScoreboard. ID que não é
// de partida nenhuma dá 404, igual à página da partida. Sem timeline (sem a
// análise do replay) a página mostra o aviso e o voltar, sem 404 — a partida
// existe, só não tem replay.
// Rota pública, como a da partida. Sem paywall no 2D.

import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ClientShell } from "@/components/client-shell/shell";
import { Panel } from "@/components/v2";
import { PageTitle } from "@/components/match/match-history-header";
import { MatchFrame } from "@/components/match/match-screen";
import type { MatchData } from "@/components/match/match-panels";
import { exemploDoReplay, voltaDoReplayDaAmostra } from "@/lib/analise/relatorio/exemplo-publico";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { amostraInterativa } from "@/lib/analise/relatorio/painel-replay";
import { parseReplayParams, replayUrl } from "@/lib/dota/timeline/replay-links";
import { canWatchReplay3D } from "@/lib/dota/replay-3d/access";
import { loadPartyScoreboard } from "@/lib/dota/party-scoreboard-server";
import { loadRankedScoreboard } from "@/lib/dota/ranked-scoreboard-server";
import { ReplayScreen } from "@/components/match/replay-screen";
import { loadSiteMatch } from "../site-match";
import { siteMatchUuid } from "../page";

export const dynamic = "force-dynamic";

type Search = { t?: string | string[]; heroi?: string | string[]; origem?: string | string[] };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("scoreboard");
  const title = t("replayMetaTitle", { id });
  const description = t("replayMetaDescription");
  return {
    title,
    description,
    // Só o exemplo editorial. O endereço compartilhado pode preservar instante, herói e origem.
    ...(exemploDoReplay(id) ? { alternates: { canonical: replayUrl(id) } } : {}),
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Sem timeline: a partida existe, só não tem replay. Aviso + voltar, sem 404. */
async function SemReplay({ id, backHref }: { id: string; backHref: string }) {
  const t = await getTranslations("scoreboard");
  return (
    <ClientShell currentRoute={`/partida/historico/${id}/replay`}>
      <MatchFrame>
        <header className="flex items-center gap-4">
          <PageTitle label={t("tabReplay")} backHref={backHref} backLabel={t("histBack")} />
        </header>
        <Panel className="px-6 py-12 text-center">
          <p className="font-body text-base text-text-body">{t("replayNoTimeline")}</p>
        </Panel>
      </MatchFrame>
    </ClientShell>
  );
}

export default async function ReplayPartidaPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const sp = parseReplayParams(query);
  // A navegação localiza segmentos, mas não traduz um slug colado à âncora.
  const locale = query.origem === "planos" && exemploDoReplay(id) ? await getLocale() : undefined;
  const voltarAmostra = voltaDoReplayDaAmostra(id, query.origem, locale);
  const t = await getTranslations("scoreboard");

  const matchUuid = await siteMatchUuid(id);
  if (matchUuid) {
    const match = await loadSiteMatch(matchUuid, id, t("colPlayer"));
    if (!match) notFound();
    return <ReplayFor id={id} data={match.data} sp={sp} amostra={voltarAmostra !== null} backHref={voltarAmostra ?? `/partida/historico/${id}`} />;
  }

  const party = await loadPartyScoreboard(id);
  if (party) {
    const backHref = voltarAmostra ?? "/partidas?tipo=party";
    if (party.kind !== "placar") return <SemReplay id={id} backHref={backHref} />;
    const s = party.scoreboard;
    const data: MatchData = {
      players: s.players,
      timeline: s.timeline,
      replay: s.replay,
      minimap: s.minimap,
      wards: s.wards,
      objectives: s.objectives,
      teamfights: s.teamfights,
      draft: s.draft,
      radiantWin: s.radiantWin,
      dotaMatchId: s.dotaMatchId,
      mvpUserId: null,
      heatmaps: s.heatmaps,
      tabs: s.tabs,
      showMmr: false,
    };
    return <ReplayFor id={id} data={data} sp={sp} amostra={voltarAmostra !== null} backHref={backHref} />;
  }

  const ranked = await loadRankedScoreboard(id);
  if (!ranked) notFound();
  const backHref = voltarAmostra ?? "/me?tab=conta";
  if (ranked.kind !== "placar") return <SemReplay id={id} backHref={backHref} />;
  const s = ranked.scoreboard;
  const data: MatchData = {
    players: s.players,
    timeline: s.timeline,
    replay: s.replay,
    minimap: s.minimap,
    wards: s.wards,
    objectives: s.objectives,
    teamfights: s.teamfights,
    draft: s.draft,
    radiantWin: s.radiantWin,
    dotaMatchId: s.dotaMatchId,
    mvpUserId: null,
    heatmaps: s.heatmaps,
    tabs: s.tabs,
    showMmr: false,
  };
  return <ReplayFor id={id} data={data} sp={sp} amostra={voltarAmostra !== null} backHref={backHref} />;
}

async function ReplayFor({ id, data, sp, backHref, amostra }: {
  amostra: boolean;
  id: string;
  data: MatchData;
  sp: ReturnType<typeof parseReplayParams>;
  backHref: string;
}) {
  const timeline = data.timeline;
  if (!timeline) return <SemReplay id={id} backHref={backHref} />;
  // Valor inválido é ignorado, nunca 404: t além da duração e heroi fora de 0–9 somem.
  const initialT = sp.t !== null ? Math.min(sp.t, timeline.durationSec) : null;
  const initialHero = sp.heroi !== null && timeline.players[sp.heroi] ? sp.heroi : null;
  const destaque = amostra ? amostraInterativa(timeline, sp.t, sp.heroi) : null;
  const [showReplay3D, showOwnReport] = await Promise.all([
    canWatchReplay3D(timeline.matchId),
    // O replay continua público quando o relatório está desligado ou a leitura da chave falha.
    destaque !== null ? minhasPartidasOn().catch(() => false) : false,
  ]);
  return (
    <ClientShell
      currentRoute={`/partida/historico/${id}/replay`}
      reserveReportControls={destaque !== null}
      backHref={destaque ? backHref : undefined}
    >
      <ReplayScreen
        data={{ timeline, replay: data.replay, radiantWin: data.radiantWin, dotaMatchId: data.dotaMatchId }}
        showReplay3D={showReplay3D} backHref={backHref}
        initialT={destaque?.inicio ?? initialT} initialHero={destaque?.foco ?? initialHero}
        momentos={destaque?.momentos} showOwnReport={showOwnReport}
      />
    </ClientShell>
  );
}
