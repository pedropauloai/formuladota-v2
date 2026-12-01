// A tela de uma partida do site (lobby, com MMR): o topo com o placar, o aviso público de quem foi banido nesta
// partida (anti-anonimato: todos veem) e as abas. O admin vê o reprocessar do OpenDota ao lado do ID.

import { getLocale, getTranslations } from "next-intl/server";
import { Ban } from "lucide-react";
import { Panel } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { MatchScreen } from "@/components/match/match-screen";
import { MatchHistoryHeader } from "@/components/match/match-history-header";
import { ReprocessMatchButton } from "@/components/match/reprocess-match-button";
import { UserAvatar } from "@/components/ui/avatar";
import { UserHoverCard } from "@/components/profile/user-hover-card";
import type { MatchBan } from "@/lib/queries/match-bans";
import { graphsPanelFor } from "@/components/match/timeline/graphs-slot";
import type { TimelineLab } from "@/lib/dota/timeline/lab";
import type { SiteMatch } from "./site-match";

const DATE_LOCALES: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

async function BansNotice({ bans, avatars }: { bans: MatchBan[]; avatars: Map<string, string | null> }) {
  const t = await getTranslations("scoreboard");
  return (
    <Panel as="section" tone="live" className="p-4">
      <h2 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.15em] text-brand-text">
        <Ban size={16} aria-hidden="true" />
        {t("histBansTitle", { count: bans.length })}
      </h2>
      <ul className="mt-2 space-y-2">
        {bans.map((b) => (
          <li key={b.userId} className="text-sm">
            <UserHoverCard userId={b.userId} className="inline-flex items-center gap-2 align-middle font-body font-semibold text-text-display hover:text-brand-text">
              <UserAvatar src={avatars.get(b.userId) || undefined} alt="" fallback={(b.username ?? t("colPlayer")).slice(0, 2).toUpperCase()} size="xs" />
              {b.username ?? t("colPlayer")}
            </UserHoverCard>
            {b.antipattern && <span className="ml-2 font-display text-xs font-semibold uppercase tracking-wide text-brand-text">{b.antipattern}</span>}
            {b.notes && <span className="mt-0.5 block font-body text-xs leading-relaxed text-text-muted">{b.notes}</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export async function SiteMatchPage({ id, match, lab }: { id: string; match: SiteMatch; lab: TimelineLab }) {
  const t = await getTranslations("scoreboard");
  const locale = await getLocale();
  const dateStr = match.enrichedAt
    ? new Date(match.enrichedAt).toLocaleDateString(DATE_LOCALES[locale] ?? "en-US", { day: "2-digit", month: "2-digit", year: "numeric" })
    : null;
  const header = (
    <MatchHistoryHeader
      radiantWin={match.data.radiantWin}
      radiantScore={match.radiantScore}
      direScore={match.direScore}
      durationMin={match.durationMin}
      label={t("histMatchLabel")}
      dateStr={dateStr}
      dotaMatchId={match.dotaMatchId}
      actions={match.viewerIsAdmin ? <ReprocessMatchButton matchId={match.matchUuid} dotaMatchId={id} /> : null}
      backHref="/me"
    />
  );
  return (
    <ClientShell currentRoute={`/partida/historico/${id}`}>
      <MatchScreen
        header={header}
        notice={match.bans.length > 0 ? <BansNotice bans={match.bans} avatars={match.avatars} /> : null}
        data={match.data}
        graphs={graphsPanelFor(lab, match.data, match.timeline)}
        initialTab={lab.variant ? "graphs" : undefined}
      />
    </ClientShell>
  );
}
