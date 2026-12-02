// A coluna da direita da ficha: a Build do PPA (das partidas dele no patch, com o minuto dele ao lado do da faixa)
// e o botão de jogar com ele, as vitórias recentes do topo em resumo e o "Como ler".

import { BookOpen, Crown, Swords } from "lucide-react";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import { CardHeader } from "@/components/client-shell/sidebar-card-header";
import type { HeroBuild } from "@/lib/dota/hero-meta/assemble";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { roleKey } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { AbilityIcon, ItemIcon } from "./hero-parts";
import { ago, stratzMatchUrl } from "./hero-matches";

const RECENT_ROWS = 8;

/** O minuto mediano da faixa para o mesmo item, quando ele está na build. */
function faixaMinute(build: HeroBuild | null, itemId: number): number | null {
  if (!build) return null;
  const all = [...build.phases.comeco, ...build.phases.meio, ...build.phases.fim, ...build.situational];
  return all.find((i) => i.itemId === itemId)?.minute ?? null;
}

export async function PpaCard({ data, heroName }: { data: HeroPageData; heroName: string }) {
  const [t, tm, labels] = await Promise.all([getTranslations("metaHero"), getTranslations("meta"), faixaLabels()]);
  const ppa = data.ppa;
  const positions = ppa
    ? Object.entries(ppa.build.positions)
        .sort((a, b) => b[1] - a[1])
        .map(([role, count]) => t("ppaPositions", { count, role: tm(roleKey(role as "1")) }))
        .join(", ")
    : "";
  return (
    <article className={cn(panel("gold"), "overflow-hidden")}>
      <CardHeader icon={Crown} title={t("ppaTitle")} subtitle={ppa ? t("ppaSubtitle", { count: ppa.build.matches, hero: heroName, patch: ppa.patch, wins: ppa.build.wins }) : null} />
      {ppa && (
        <div className="flex flex-col gap-3 px-3 py-3">
          {positions && <p className="font-body text-[0.7rem] text-text-faded">{positions}</p>}
          <ul className="flex flex-col gap-2">
            {ppa.build.items.map((item) => {
              const bracket = faixaMinute(data.build, item.itemId);
              return (
                <li key={item.itemId} className="flex items-center gap-2.5">
                  <ItemIcon id={item.itemId} size="sm" />
                  <span className="font-display-condensed text-lg leading-none tabular-nums text-gold">{t("ppaItem", { ppa: item.minute })}</span>
                  {bracket !== null && (
                    <span className="font-body text-[0.7rem] tabular-nums text-text-faded">{t("ppaVsFaixa", { faixa: labels[data.faixa], minute: bracket })}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {ppa.build.skills && (
            <div className="flex flex-col gap-1.5">
              <span className="font-body text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-muted">{t("ppaSkills")}</span>
              <span className="flex flex-wrap gap-0.5">
                {ppa.build.skills.skills.map((id, i) => (
                  <AbilityIcon key={i} heroId={data.heroId} id={id} size={22} talentLabel={t("talent")} />
                ))}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="border-t border-border-subtle px-3 py-3">
        <Link href="/fila" className={plate({ kind: "cta", block: true })}>
          {t("playWithPpa")}
        </Link>
      </div>
    </article>
  );
}

export async function RecentCard({ data }: { data: HeroPageData }) {
  const t = await getTranslations("metaHero");
  if (data.recent.length === 0) return null;
  const now = new Date();
  return (
    <article className={cn(panel("neutral"), "overflow-hidden")}>
      <CardHeader icon={Swords} title={t("matchesTitle")} />
      <ul className="flex flex-col py-1">
        {data.recent.slice(0, RECENT_ROWS).map((m) => (
          <li key={m.id}>
            <a
              href={stratzMatchUrl(m.id)}
              target="_blank"
              rel="noreferrer"
              aria-label={t("openStratz", { id: m.id })}
              className="flex items-center gap-2 px-3 py-1.5 transition-colors hover:bg-bg-elevated/60 [&_[data-dica]]:relative"
            >
              <span className="w-16 shrink-0 font-body text-[0.75rem] tabular-nums text-text-display">{`${m.kills}/${m.deaths}/${m.assists}`}</span>
              <span className="flex flex-1 gap-0.5">
                {m.items.map(([id], i) => (
                  <ItemIcon key={`${id}-${i}`} id={id} size="xs" inLink />
                ))}
              </span>
              <span className="shrink-0 font-body text-[0.65rem] text-text-faded">{ago(t, m.at, now)}</span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}

export async function HeroHowToRead() {
  const t = await getTranslations("metaHero");
  const b = (chunks: ReactNode) => <strong className="font-semibold text-text-display">{chunks}</strong>;
  return (
    <article className={cn(panel("neutral"), "overflow-hidden")}>
      <CardHeader icon={BookOpen} title={t("howToRead")} />
      <div className="flex flex-col gap-2 px-3 py-3 font-body text-[0.8rem] leading-relaxed text-text-muted">
        <p>{t.rich("readAdjusted", { b })}</p>
        <p>{t.rich("readTime", { b })}</p>
        <p>{t.rich("readWindow", { b })}</p>
      </div>
    </article>
  );
}
