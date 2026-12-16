// Resumo da Liga no client: mesma fonte do histórico, sem misturar com a PT.
import Image from "next/image";
import { ArrowRight, History } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { getHeroById, type HeroData } from "@/lib/queries/heroes";
import { getRecentScores } from "@/lib/queries/matches-feed";
import { CardHeader } from "./sidebar-card-header";
import { CardCta } from "./sidebar-card-cta";

type Scores = Awaited<ReturnType<typeof getRecentScores>>;
type Match = NonNullable<Scores>[number];
type SidebarTranslator = Awaited<ReturnType<typeof getTranslations<"shell.sidebar">>>;

const matchLink = "min-h-11 px-2.5 py-1 tabular-nums text-text-body hover:bg-bg-elevated focus-visible:bg-bg-elevated focus-visible:outline-offset-[-2px]";

export function lerUltimosPlacares() {
  return getRecentScores(3).catch(() => null);
}

export async function RecentMatchesCard({
  scores = lerUltimosPlacares(),
  showHeroes = false,
}: {
  scores?: Promise<Scores>;
  showHeroes?: boolean;
} = {}) {
  const [t, list, locale] = await Promise.all([
    getTranslations("shell.sidebar"), scores, showHeroes ? getLocale() : "pt",
  ]);

  return (
    <article className={cn(panel("neutral"), "overflow-hidden")} aria-label={t("recentTitle")}>
      <CardHeader icon={History} title={t("recentTitle")} />
      {list?.length ? (
        <ol className="divide-y divide-border-subtle">
          {list.map((match) => (
            <li key={match.dotaMatchId}>
              {showHeroes ? <LineupLink match={match} t={t} locale={locale} /> : <ScoreLink match={match} t={t} />}
            </li>
          ))}
        </ol>
      ) : (
        <p className="p-3 text-sm text-text-body">{t(list ? "recentEmpty" : "recentFailure")}</p>
      )}
      <CardCta href="/partidas" label={t("recentCta")} />
    </article>
  );
}

function Score({ match }: { match: Match }) {
  return (
    <span className="whitespace-nowrap font-display text-base font-bold leading-none">
      <span className={match.radiantWin === true ? "text-play-primary" : undefined}>{match.radiantScore ?? "—"}</span>
      <span className="mx-1 text-text-muted">:</span>
      <span className={match.radiantWin === false ? "text-brand-text" : undefined}>{match.direScore ?? "—"}</span>
    </span>
  );
}

function Duration({ match }: { match: Match }) {
  return <span className="whitespace-nowrap text-text-muted">{match.durationMin == null ? "—" : `${match.durationMin} min`}</span>;
}

function ScoreLink({ match, t }: { match: Match; t: SidebarTranslator }) {
  return (
    <Link
      href={`/partida/historico/${match.dotaMatchId}`}
      prefetch={false}
      aria-label={t("scoreAria", { id: match.dotaMatchId, radiant: match.radiantScore ?? "—", dire: match.direScore ?? "—" })}
      className={cn(matchLink, "group flex flex-wrap items-center justify-between gap-1 px-3 text-sm")}
    >
      <span className="font-body font-semibold">#{match.dotaMatchId}</span>
      <Score match={match} />
      <Duration match={match} />
      <ArrowRight size={13} aria-hidden="true" className="text-gold-bright motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
    </Link>
  );
}

function heroName(hero: HeroData, locale: string) {
  return locale === "pt" ? hero.name_pt : hero.name_en;
}

function LineupLink({ match, t, locale }: { match: Match; t: SidebarTranslator; locale: string }) {
  const radiant = match.radiantHeroes.map((id) => id == null ? null : getHeroById(id));
  const dire = match.direHeroes.map((id) => id == null ? null : getHeroById(id));
  const names = (team: (HeroData | null)[]) =>
    team.flatMap((hero) => hero ? [heroName(hero, locale)] : []).join(", ") || t("lineupUnavailable");

  return (
    <Link
      href={`/partida/historico/${match.dotaMatchId}`}
      prefetch={false}
      aria-label={t("lineupScoreAria", {
        radiant: match.radiantScore ?? "—",
        dire: match.direScore ?? "—",
        radiantHeroes: names(radiant),
        direHeroes: names(dire),
      })}
      className={cn(matchLink, "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2")}
    >
      <HeroLineup heroes={radiant} locale={locale} side="radiant" />
      <span aria-hidden="true" className="flex min-w-10 flex-col items-center gap-0.5 text-xs leading-none">
        <Score match={match} />
        <Duration match={match} />
      </span>
      <HeroLineup heroes={dire} locale={locale} side="dire" />
    </Link>
  );
}

function HeroLineup({ heroes, locale, side }: { heroes: (HeroData | null)[]; locale: string; side: "radiant" | "dire" }) {
  return (
    <span
      aria-hidden="true"
      data-team={side}
      className={cn("grid w-full min-w-0 max-w-36 grid-cols-5 gap-0.5", side === "radiant" ? "justify-self-end" : "justify-self-start")}
    >
      {Array.from({ length: 5 }, (_, slot) => {
        const hero = heroes[slot];
        return hero ? (
          <span key={slot} {...dicaHeroi(hero.id, { focavel: false })} className="aspect-square min-w-0 overflow-hidden rounded-sm bg-bg-deep ring-1 ring-border-subtle">
            <Image src={hero.image_icon} alt={heroName(hero, locale)} width={28} height={28} unoptimized className="block size-full object-cover" />
          </span>
        ) : <span key={slot} />;
      })}
    </span>
  );
}
