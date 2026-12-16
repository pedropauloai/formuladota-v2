// O feed das partidas da liga: "Acontecendo agora" (lobbies in_progress) e o histórico paginado,
// SSR pelas RPCs públicas live_matches / recent_matches (migration 099).

import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Radio, History, Swords } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { getLiveMatches, getRecentMatches } from "@/lib/queries/matches-feed";
import { HistoryMatchCard, LiveMatchCard } from "@/components/match/match-feed-cards";
import { MatchIdSearch } from "@/components/match/match-id-search";

export const LIGA_PAGE_SIZE = 20;

export async function LigaFeed({ page }: { page: number }) {
  const t = await getTranslations("matchesFeed");
  const offset = (page - 1) * LIGA_PAGE_SIZE;
  const [live, rows] = await Promise.all([
    page === 1 ? getLiveMatches() : Promise.resolve([]),
    getRecentMatches(LIGA_PAGE_SIZE + 1, offset),
  ]);
  const history = rows.slice(0, LIGA_PAGE_SIZE);
  const hasNext = rows.length > LIGA_PAGE_SIZE;

  return (
    <section>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-brand-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 font-display-condensed text-[3rem] uppercase leading-[0.9] text-text-display md:text-[4.2rem]">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-2xl font-body text-sm text-text-muted">{t("subtitle")}</p>
        </div>
        {/* Buscar partida por ID (dota_match_id) leva ao placar do histórico. */}
        <div className="w-full shrink-0 sm:w-80">
          <MatchIdSearch />
        </div>
      </header>

      {/* Acontecendo agora (só na 1ª página). */}
      {live.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-widest text-play-primary">
            <Radio size={14} aria-hidden="true" />
            {t("liveTitle")}
          </h2>
          <div className="grid gap-2">
            {live.map((m) => (
              <LiveMatchCard key={m.dotaMatchId} match={m} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-widest text-text-faded">
          <History size={14} aria-hidden="true" />
          {t("historyTitle")}
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title={t("historyEmptyTitle")}
            description={t("historyEmptyDescription")}
            icon={<Swords />}
          />
        ) : (
          <div className="grid gap-2">
            {history.map((m) => (
              <HistoryMatchCard key={m.dotaMatchId} match={m} />
            ))}
          </div>
        )}

        {(hasNext || page > 1) && (
          <nav className="mt-6 flex items-center justify-center gap-4">
            {page > 1 && (
              <Link
                href={`/partidas?page=${page - 1}`}
                className="font-display text-sm uppercase tracking-widest text-text-muted transition-colors hover:text-text-display"
              >
                {t("prevPage")}
              </Link>
            )}
            <span className="font-mono text-sm tabular-nums text-text-display">
              {t("pageLabel", { page })}
            </span>
            {hasNext && (
              <Link
                href={`/partidas?page=${page + 1}`}
                className="font-display text-sm uppercase tracking-widest text-text-muted transition-colors hover:text-text-display"
              >
                {t("nextPage")}
              </Link>
            )}
          </nav>
        )}
      </section>
    </section>
  );
}
