// A aba Partidas, no molde da aba Matches do Dota2ProTracker: as partidas do topo (vitórias e derrotas dos
// jogadores de Divino e Imortal que a STRATZ destaca com o herói na função), cada linha com o resultado, a medalha
// e o nome do profissional quando é um, o K/D/A, o IMP, os 6 itens do fim com o minuto da compra e as habilidades
// de 1 a 10. O clique abre a partida na STRATZ, fora do site.

import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { rankTierToDotaRank } from "@/lib/dota/rank-badges";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import type { RecentMatch } from "@/lib/dota/hero-meta/recent";
import { ItemIcon, AbilityIcon, PanelTitle } from "./hero-parts";
import { TH } from "@/components/match/shared";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

function stratzMatchUrl(id: number): string {
  return `https://stratz.com/matches/${id}`;
}

function mmss(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "há 3 horas" ou "há 2 dias", a partir do começo da partida. */
function ago(t: T, atSeconds: number, now: Date): string {
  const hours = Math.max(1, Math.round((now.getTime() / 1000 - atSeconds) / 3600));
  return hours < 48 ? t("agoHours", { count: hours }) : t("agoDays", { count: Math.round(hours / 24) });
}

function Medal({ rank }: { rank: number | null }) {
  const medal = rankTierToDotaRank(rank, null);
  if (!medal) return <span className="text-text-faded">-</span>;
  const stars = rank !== null && rank < 80 ? rank % 10 : undefined;
  return <DotaRankMedal rank={medal} size="sm" tooltip={false} stars={stars} />;
}

function MatchRow({ heroId, m, t, now }: { heroId: number; m: RecentMatch; t: T; now: Date }) {
  return (
    <tr className="border-t border-border-subtle/60 align-middle transition-colors hover:bg-bg-elevated/60">
      <td className="px-3 py-2">
        <span className={cn("font-display-condensed text-lg uppercase leading-none", m.won ? "text-success" : "text-brand-text")}>{m.won ? t("won") : t("lost")}</span>
      </td>
      <td className="px-2 py-2">
        <span className="flex items-center gap-2">
          <Medal rank={m.rank} />
          {m.pro && <span className="font-display-condensed text-lg uppercase leading-none tracking-[0.04em] text-gold">{m.pro}</span>}
        </span>
      </td>
      <td className="px-2 py-2 font-body text-sm tabular-nums text-text-display">{`${m.kills} / ${m.deaths} / ${m.assists}`}</td>
      <td className="px-2 py-2 font-body text-sm tabular-nums text-gold">{m.imp ?? "-"}</td>
      <td className="px-2 py-2">
        <span className="flex gap-1">
          {m.items.map(([id, minute], i) => (
            <span key={`${id}-${i}`} className="flex flex-col items-center gap-0.5">
              <ItemIcon id={id} size="sm" />
              <span className="font-body text-[0.65rem] tabular-nums text-text-faded">{minute === null ? "" : `${minute}'`}</span>
            </span>
          ))}
        </span>
      </td>
      <td className="px-2 py-2">
        <span className="flex gap-0.5">
          {m.skills.slice(0, 10).map((id, i) => (
            <AbilityIcon key={i} heroId={heroId} id={id} size={22} talentLabel={t("talent")} />
          ))}
        </span>
      </td>
      <td className="px-2 py-2 font-body text-sm tabular-nums text-text-muted">{mmss(m.durationSeconds)}</td>
      <td className="px-2 py-2 font-body text-xs text-text-faded">{ago(t, m.at, now)}</td>
      <td className="px-3 py-2 text-right">
        <a href={stratzMatchUrl(m.id)} target="_blank" rel="noreferrer" aria-label={t("openStratz", { id: m.id })} className="inline-flex text-text-faded hover:text-gold">
          <ExternalLink size={16} aria-hidden="true" />
        </a>
      </td>
    </tr>
  );
}

export async function MatchesTab({ data }: { data: HeroPageData }) {
  const t = await getTranslations("metaHero");
  const now = new Date();
  return (
    <section className={cn(panel("neutral"), "flex flex-col")}>
      <PanelTitle aside={t("matchesNote")}>{t("matchesTitle")}</PanelTitle>
      {data.recent.length === 0 ? (
        <p className="px-3 py-4 font-body text-sm text-text-muted">{t("matchesEmpty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] font-body">
            <thead>
              <tr className="text-left">
                {[t("colResult"), t("colMedal"), t("colKda"), t("colImp"), t("colItems"), t("colSkills"), t("colDuration"), t("colWhen")].map((label) => (
                  <th key={label} scope="col" className={TH}>
                    {label}
                  </th>
                ))}
                <th scope="col" className={TH}>
                  <span className="sr-only">STRATZ</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.recent.map((m) => (
                <MatchRow key={m.id} heroId={data.heroId} m={m} t={t} now={now} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
