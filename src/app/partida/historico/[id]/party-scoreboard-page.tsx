// Placar de uma partida com a galera (party_participacoes): o mesmo placar das partidas do site, montado do JSON do
// OpenDota que o cron guarda, sem as partes de MMR. Sem a análise do replay, só as abas com dado; sem o JSON
// ainda, o aviso de que o placar chega em alguns minutos.

import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Panel, textLink } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { MatchFrame, MatchScreen } from "@/components/match/match-screen";
import { MatchHistoryHeader, PageTitle } from "@/components/match/match-history-header";
import type { PartyScoreboard } from "@/lib/dota/party-scoreboard";
import type { PartyScoreboardResult } from "@/lib/dota/party-scoreboard-server";

const DATE_LOCALES: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

async function Scoreboard({ s }: { s: PartyScoreboard }) {
  const t = await getTranslations("scoreboard");
  const locale = await getLocale();
  const dateStr =
    s.startTime === null
      ? null
      : new Date(s.startTime * 1000).toLocaleDateString(DATE_LOCALES[locale] ?? "en-US", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
  const header = (
    <MatchHistoryHeader
      radiantWin={s.radiantWin}
      radiantScore={s.radiantScore}
      direScore={s.direScore}
      durationMin={s.durationMin}
      label={t("histPartyLabel")}
      dateStr={dateStr}
      dotaMatchId={s.dotaMatchId}
      backHref="/partidas"
    />
  );
  const data = {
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
  return <MatchScreen header={header} data={data} />;
}

async function Pending({ dotaMatchId }: { dotaMatchId: string }) {
  const t = await getTranslations("scoreboard");
  return (
    <MatchFrame>
      <header className="flex items-center gap-4">
        <PageTitle label={t("histPartyLabel")} backHref="/partidas" backLabel={t("histBack")} />
      </header>
      <Panel className="flex flex-col items-center gap-4 px-6 py-12 text-center">
        <p className="font-body text-base text-text-body">{t("histPartyPending")}</p>
        <a href={`https://www.opendota.com/matches/${dotaMatchId}`} target="_blank" rel="noopener noreferrer" className={cn(textLink, "gap-2")}>
          OpenDota
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      </Panel>
    </MatchFrame>
  );
}

export async function PartyScoreboardPage({ id, result }: { id: string; result: PartyScoreboardResult }) {
  return (
    <ClientShell currentRoute={`/partida/historico/${id}`}>
      {result.kind === "placar" ? <Scoreboard s={result.scoreboard} /> : <Pending dotaMatchId={result.dotaMatchId} />}
    </ClientShell>
  );
}
