// As partidas que o PPA registra com o ID no painel da fila, com o resumo que o cron guarda do
// OpenDota (store_owner_proof): a página só lê o banco, nunca chama o OpenDota na visita.

import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, textLink } from "@/components/v2";
import { getOwnerProof } from "@/lib/loja/owner-proof";
import { getRegisteredPartyMatches, type RegisteredPartyMatch } from "@/lib/loja/fila/party-matches";
import type { PartyMatchSummary } from "@/lib/loja/fila/party-match";
import { partySlots } from "@/lib/loja/fila/party-slots";
import { partyMatchHref } from "@/lib/dota/match-href";
import { PartySlotTile } from "./party-slot";

// Quem jogou (cada herói com quem jogou com ele), resultado, duração e quando, como o histórico do cliente do Dota.
// A linha inteira abre o placar (pedido do PPA, 01/12/2026): o link fica esticado por baixo e só as vagas, que levam
// ao perfil de quem jogou, ficam por cima dele.
const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_130px_64px_104px] md:gap-x-5";

type T = Awaited<ReturnType<typeof getTranslations>>;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// O placar de abates, o da party primeiro.
const kills = (s: PartyMatchSummary) => (s.radiant === false ? { party: s.direScore, enemy: s.radiantScore } : { party: s.radiantScore, enemy: s.direScore });

async function loadMatches(): Promise<RegisteredPartyMatch[]> {
  try {
    return await getRegisteredPartyMatches();
  } catch (err) {
    // Sem o banco, a página mostra o vazio em vez de cair.
    console.error("[partidas] partidas da party:", err instanceof Error ? err.message : err);
    return [];
  }
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd className="font-display-condensed text-[2.6rem] leading-none tabular-nums text-gold">{value}</dd>
      <dd className="mt-1 font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{label}</dd>
    </div>
  );
}

function Result({ summary, t }: { summary: PartyMatchSummary | undefined; t: T }) {
  if (!summary) return <span className="font-body text-xs text-text-faded">{t("partyPending")}</span>;
  if (summary.won === null) return <span className="font-body text-xs text-text-faded">{t("partyNoResult")}</span>;
  return (
    <span>
      <span className={cn("block font-display text-sm font-bold uppercase tracking-[0.08em]", summary.won ? "text-play-primary" : "text-brand-text")}>
        {summary.won ? t("partyWon") : t("partyLost")}
      </span>
      <span className="block font-body text-xs tabular-nums text-text-muted">{t("partyKills", kills(summary))}</span>
    </span>
  );
}

function MatchRow({ match, summary, locale, t }: { match: RegisteredPartyMatch; summary: PartyMatchSummary | undefined; locale: string; t: T }) {
  const at = summary?.startTime ? new Date(summary.startTime * 1000) : new Date(match.playedAt);
  const when = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return (
    <li className={cn("relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 transition-colors hover:bg-bg-elevated/60", COLUMNS)}>
      <Link
        href={partyMatchHref(match.matchId)}
        aria-label={t("partyScoreboardAria", { id: match.matchId })}
        className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text-display"
      />
      <ul aria-label={t("partyColPlayers")} className="pointer-events-none relative flex flex-wrap gap-3">
        {partySlots(summary, match.players).map((slot) => (
          <li key={slot.player.userId} className="pointer-events-auto">
            <PartySlotTile slot={slot} locale={locale} />
          </li>
        ))}
      </ul>
      <Result summary={summary} t={t} />
      <span className="font-body text-sm tabular-nums text-text-muted">
        <span className="sr-only">{t("partyColDuration")}: </span>
        {summary ? clock(summary.duration) : "-"}
      </span>
      <time dateTime={at.toISOString()} className="font-body text-sm tabular-nums text-text-muted">
        {when.format(at)}
      </time>
    </li>
  );
}

export async function PartyMatchesSection() {
  const [t, locale, matches, owner] = await Promise.all([getTranslations("matchesFeed"), getLocale(), loadMatches(), getOwnerProof()]);
  const byId = new Map((owner?.partyMatches ?? []).map((s) => [s.matchId, s]));
  const wins = matches.filter((m) => byId.get(m.matchId)?.won === true).length;
  // Jogadores da galera: o PPA está em todas e não conta.
  const players = new Set(matches.flatMap((m) => m.players.filter((p) => !p.owner).map((p) => p.userId))).size;

  return (
    <section aria-labelledby="partidas-com-a-galera" className="space-y-5 md:space-y-6">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h1 id="partidas-com-a-galera" className="font-display-condensed text-[3rem] uppercase leading-[0.85] text-text-display md:text-[4.2rem]">
            {t("partyTitle")}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-text-body">{t("partySubtitle")}</p>
        </div>
        {matches.length > 0 && (
          <dl className="flex shrink-0 gap-8">
            <Stat value={matches.length} label={t("partyStatMatches", { count: matches.length })} />
            <Stat value={wins} label={t("partyStatWins", { count: wins })} />
            <Stat value={players} label={t("partyStatPlayers", { count: players })} />
          </dl>
        )}
      </header>

      {matches.length === 0 ? (
        <div className={cn(panel("neutral"), "px-6 py-12 text-center")}>
          <p className="font-display text-lg font-bold uppercase tracking-[0.06em] text-text-display">{t("partyEmptyTitle")}</p>
          <p className="mx-auto mt-2 max-w-md font-body text-sm text-text-muted">{t("partyEmptyBody")}</p>
        </div>
      ) : (
        <div className={cn(panel("neutral"), "overflow-hidden")}>
          <div aria-hidden="true" className={cn("hidden whitespace-nowrap border-b border-border-subtle/60 px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-faded", COLUMNS)}>
            <span>{t("partyColPlayers")}</span>
            <span>{t("partyColResult")}</span>
            <span>{t("partyColDuration")}</span>
            <span>{t("partyColWhen")}</span>
          </div>
          <ul className="divide-y divide-border-subtle/40">
            {matches.map((m) => (
              <MatchRow key={m.matchId} match={m} summary={byId.get(m.matchId)} locale={locale} t={t} />
            ))}
          </ul>
        </div>
      )}

      <Link href="/fila" className={textLink}>
        {t("partyHowLink")}
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}
