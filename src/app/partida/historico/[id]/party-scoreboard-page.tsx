// Placar de uma partida com a galera (party_participacoes): o mesmo placar das partidas do site, montado do
// JSON do OpenDota que o cron guarda, sem as partes de MMR. Sem a análise do replay, só as abas com dado;
// sem o JSON ainda, o aviso de que o placar chega em alguns minutos.

import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ClientShell } from "@/components/client-shell/shell";
import { MatchDetail } from "@/components/match/match-detail";
import { MatchHistoryHeader } from "@/components/match/match-history-header";
import type { PartyScoreboard } from "@/lib/dota/party-scoreboard";
import type { PartyScoreboardResult } from "@/lib/dota/party-scoreboard-server";

const DATE_LOCALES: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

async function Scoreboard({ s }: { s: PartyScoreboard }) {
  const t = await getTranslations("scoreboard");
  const locale = await getLocale();
  const dateStr =
    s.startTime === null
      ? null
      : new Date(s.startTime * 1000).toLocaleDateString(DATE_LOCALES[locale] ?? "en-US", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          timeZone: "America/Sao_Paulo",
        });
  return (
    <>
      <MatchHistoryHeader
        radiantWin={s.radiantWin}
        radiantScore={s.radiantScore}
        direScore={s.direScore}
        durationMin={s.durationMin}
        label={t("histPartyLabel")}
        dateStr={dateStr}
        dotaMatchId={s.dotaMatchId}
      />
      <MatchDetail
        players={s.players}
        advantage={s.advantage}
        series={s.series}
        wards={s.wards}
        objectives={s.objectives}
        teamfights={s.teamfights}
        draft={s.draft}
        radiantWin={s.radiantWin}
        dotaMatchId={s.dotaMatchId}
        mvpUserId={null}
        heatmaps={s.heatmaps}
        tabs={s.tabs}
        showMmr={false}
      />
    </>
  );
}

async function Pending({ dotaMatchId }: { dotaMatchId: string }) {
  const t = await getTranslations("scoreboard");
  return (
    <section className="rounded-[var(--radius-lg)] border border-border-subtle bg-bg-elevated/40 px-6 py-10 text-center">
      <p className="font-display text-sm font-bold uppercase tracking-wide text-text-display">{t("histPartyLabel")}</p>
      <p className="mt-2 font-body text-sm text-text-muted">{t("histPartyPending")}</p>
      <a
        href={`https://www.opendota.com/matches/${dotaMatchId}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 font-display text-xs uppercase tracking-wide text-text-muted transition-colors hover:text-text-display"
      >
        OpenDota
        <ExternalLink className="size-3.5" />
      </a>
    </section>
  );
}

export async function PartyScoreboardPage({ id, result }: { id: string; result: PartyScoreboardResult }) {
  const t = await getTranslations("scoreboard");
  return (
    <ClientShell currentRoute={`/partida/historico/${id}`}>
      <div className="mx-auto w-full max-w-7xl px-4 py-8">
        <Link
          href="/partidas"
          className="mb-5 inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-wide text-text-muted transition-colors hover:text-text-display"
        >
          <ArrowLeft className="size-3.5" />
          {t("histBack")}
        </Link>
        {result.kind === "placar" ? <Scoreboard s={result.scoreboard} /> : <Pending dotaMatchId={result.dotaMatchId} />}
      </div>
    </ClientShell>
  );
}
