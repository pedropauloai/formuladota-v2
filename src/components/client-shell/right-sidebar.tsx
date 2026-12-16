// Lateral pública do client. A busca pode estar pausada sem fechar o
// histórico nem o ranking. Não buscamos votos ou dados da party nesta tela.

import { Link } from "@/i18n/navigation";
import { ArrowRight, MessageSquare, BookOpen, FileText, History, Trophy, Gavel } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel, textLink } from "@/components/v2";
import { getRecentScores } from "@/lib/queries/matches-feed";
import { getWallOfShame, type WallEntry } from "@/lib/queries/wall-of-shame";
import { UserAvatar } from "@/components/ui/avatar";
import { CardHeader } from "./sidebar-card-header";
import styles from "./hub-center.module.css";

const HEROES_FULL_BG =
  "https://cdn.steamstatic.com/apps/dota2/images/dota_react/home/heroes_full.jpg";

interface Props {
  floating?: boolean;
  showRankedComPro?: boolean;
  showLiga?: boolean;
}

export async function DashboardRightSidebar({
  floating,
  showRankedComPro = false,
  showLiga = false,
}: Props) {
  const [t, scores, bans] = await Promise.all([
    getTranslations("shell"),
    getRecentScores(3).catch(() => null),
    showLiga ? getWallOfShame().catch(() => null) : null,
  ]);

  // pr-10 (2.5rem) = mesma margem direita do botão "Buscar Partida" (sm:mr-10
  // no play-menu) → a borda direita dos cards alinha com a do botão (Pedro 2026-07-02).
  // *:shrink-0: em tela baixa a coluna rola, em vez de espremer os cards e cortar o fim de cada um.
  const wrapperCls = floating
    ? "flex w-full flex-col gap-3 py-3 pl-3 pr-10 overflow-y-auto *:shrink-0"
    : "hidden lg:flex flex-col gap-3 bg-gradient-to-l from-black/70 via-black/40 to-transparent pl-4 pr-10 pt-4 pb-[80px] xl:pb-[96px] 2xl:pb-[112px] backdrop-blur-sm overflow-y-auto *:shrink-0";

  return (
    <aside className={cn(wrapperCls, floating && styles.rail)}>
      <article className={cn(panel("neutral"), "overflow-hidden")}>
        <CardHeader icon={History} title={t("sidebar.recentTitle")} />
        {scores?.length ? (
          <ol className="divide-y divide-border-subtle">
            {scores.map((m) => (
              <li key={m.dotaMatchId}>
                <Link
                  href={`/partida/historico/${m.dotaMatchId}`}
                  prefetch={false}
                  aria-label={t("sidebar.scoreAria", {
                    id: m.dotaMatchId, radiant: m.radiantScore ?? "—", dire: m.direScore ?? "—",
                  })}
                  className="group flex min-h-11 flex-wrap items-center justify-between gap-1 px-3 py-1 text-sm tabular-nums text-text-body hover:bg-bg-elevated focus-visible:bg-bg-elevated focus-visible:outline-offset-[-2px]"
                >
                  <span className="font-body font-semibold">#{m.dotaMatchId}</span>
                  <span className="font-display text-base font-bold">
                    <span className={m.radiantWin === true ? "text-play-primary" : undefined}>{m.radiantScore ?? "—"}</span>
                    <span className="mx-1.5 text-text-muted">:</span>
                    <span className={m.radiantWin === false ? "text-brand-text" : undefined}>{m.direScore ?? "—"}</span>
                  </span>
                  <span className="text-text-muted">{m.durationMin == null ? "—" : `${m.durationMin} min`}</span>
                  <ArrowRight size={13} aria-hidden="true" className="text-gold-bright motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="p-3 text-sm text-text-body">{t(scores ? "sidebar.recentEmpty" : "sidebar.recentFailure")}</p>
        )}
        <CardCta href="/partidas" label={t("sidebar.recentCta")} />
      </article>

      <article className={cn(panel("gold"), "overflow-hidden")}>
        <CardHeader icon={Trophy} title={t("sidebar.rankingTitle")} />
        <div className="flex items-center gap-2 px-3 pt-2">
          <span className={styles.medal} aria-hidden="true" />
          <p className="text-sm leading-snug text-text-body">{t("sidebar.rankingBody")}</p>
        </div>
        <Link href="/mmr" className="flex min-h-10 items-center justify-center px-2 text-sm font-semibold text-gold-bright hover:underline">
          {t("sidebar.seasonCta")}
        </Link>
        <CardCta href="/ranking" label={t("sidebar.rankingCta")} />
      </article>

      {/* Card "Boost de MMR / Ranked com PRO" — some quando a feature flag está off. */}
      {showRankedComPro && (
        <NewsCard
          eyebrow={t("newsEyebrow")}
          title={t("newsTitle")}
          description={t("newsDescription")}
          bg={HEROES_FULL_BG}
          href="/codigo-de-conduta"
          cta={t("newsCta")}
        />
      )}

      {bans && (
        <MuralCard
          bans={bans}
          title={t("sidebar.muralTitle")}
          count={t("sidebar.muralCount", { count: bans.length })}
          cta={t("sidebar.muralCta")}
          empty={t("sidebar.muralEmpty")}
          bannedLabel={t("sidebar.banned")}
          suspendedLabel={t("sidebar.suspended")}
        />
      )}

      <article className={cn(panel("neutral"), "overflow-hidden")}>
        <p className="border-b border-border-subtle px-3 py-2 font-display-condensed text-lg uppercase leading-none tracking-[0.06em] text-text-display">
          {t("community")}
        </p>
        <div className="space-y-1 p-2">
          <CommunityLink
            icon={MessageSquare}
            label={t("discordOfficial")}
            href="https://discord.com/invite/USntaFRS6x"
            external
          />
          <CommunityLink icon={BookOpen} label={t("codeOfConduct")} href="/codigo-de-conduta" />
          <CommunityLink icon={FileText} label={t("termsAndPrivacy")} href="/termos" />
        </div>
      </article>
    </aside>
  );
}

function CardCta({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(textLink, "flex min-h-11 justify-center border-t border-border-subtle px-3 py-2 hover:bg-bg-elevated")}>
      {label}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}

function MuralCard({
  bans,
  title,
  count,
  cta,
  empty,
  bannedLabel,
  suspendedLabel,
}: {
  bans: WallEntry[];
  title: string;
  count: string;
  cta: string;
  empty: string;
  bannedLabel: string;
  suspendedLabel: string;
}) {
  return (
    <article className={cn(panel("live"), "overflow-hidden")}>
      <p className="flex items-center gap-2 border-b border-error/25 px-3 py-2 font-display-condensed text-lg uppercase leading-none tracking-[0.06em] text-error">
        <Gavel size={14} aria-hidden="true" />
        {title}
      </p>
      {bans.length === 0 ? (
        <p className="px-3 py-4 text-center font-body text-sm text-text-faded">{empty}</p>
      ) : (
        <>
          <p className="px-3 pt-2 font-display text-sm font-bold tabular-nums text-error">{count}</p>
          <ul className="space-y-0.5 px-2 pb-1 pt-1">
            {bans.slice(0, 3).map((b) => (
              <li key={b.userId} className="flex items-center gap-2 rounded px-1 py-1">
                <span
                  className={`shrink-0 rounded-sm px-1 py-px font-display text-[0.6rem] font-bold uppercase tracking-wide ${
                    b.status === "banned"
                      ? "bg-error/20 text-error"
                      : "bg-warning/20 text-warning"
                  }`}
                >
                  {b.status === "banned" ? bannedLabel : suspendedLabel}
                </span>
                <UserAvatar src={b.avatarUrl ?? undefined} alt="" fallback={(b.username ?? "?").slice(0, 2).toUpperCase()} size="xs" className="size-5" />
                <span className="min-w-0 flex-1 truncate font-body text-sm text-text-body">
                  {b.username ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link
        href="/mural"
        className="group flex items-center justify-center gap-1.5 border-t border-error/25 px-3 py-2 font-body text-sm text-error transition-colors hover:bg-error/10"
      >
        {cta}
        <ArrowRight size={14} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </article>
  );
}

function NewsCard({
  eyebrow,
  title,
  description,
  bg,
  href,
  cta,
}: {
  eyebrow: string;
  title: string;
  description: string;
  bg: string;
  href: string;
  cta: string;
}) {
  return (
    <article className={cn(panel("neutral"), "overflow-hidden")}>
      <div
        className="relative h-32 overflow-hidden"
        style={{
          backgroundImage: `url(${bg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <p className="font-body text-sm text-brand-primary">{eyebrow}</p>
          <p className="mt-1 font-display text-lg text-text-display drop-shadow-md leading-tight">
            {title}
          </p>
        </div>
      </div>
      <div className="p-3 space-y-2">
        <p className="font-sans text-sm leading-relaxed text-text-body">{description}</p>
        <Link
          href={href}
          className="group inline-flex items-center gap-1.5 font-body text-sm text-brand-primary hover:text-text-display transition-colors"
        >
          {cta}
          <ArrowRight size={14} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}

function CommunityLink({
  icon: Icon,
  label,
  href,
  external,
}: {
  icon: typeof MessageSquare;
  label: string;
  href: string;
  external?: boolean;
}) {
  const cls =
    "flex items-center gap-2 rounded px-2 py-2 font-sans text-sm text-text-body hover:bg-bg-elevated hover:text-text-display transition-colors";
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        <Icon size={14} aria-hidden="true" />
        {label}
        <span className="ml-auto text-sm text-text-faded">↗</span>
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </Link>
  );
}
