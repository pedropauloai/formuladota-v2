// Aba Builds, como o STRATZ: a ordem das skills, as botas e os itens importantes com o minuto da compra e o item
// neutro de cada jogador, numa tabela só com os dois times.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { dicaHabilidade, dicaItem, dicaTalento } from "@/lib/dota/dicas/alvo";
import { Panel } from "@/components/v2";
import type { PlayerFull, BuildPurchase, BuildSkill } from "@/lib/dota/match-stats";
import { EMPTY, PlayerLabel, ROW, TH, TeamRow, mmss, splitTeams } from "@/components/match/shared";
import { TEAMS } from "@/components/match/team";

const HEADERS = ["colPlayer", "colBuildSkills", "colBuildBoots", "colBuildKeyItems", "colBuildNeutral"] as const;

function SkillIcons({ skills, heroId }: { skills: BuildSkill[]; heroId: number }) {
  const t = useTranslations("scoreboard");
  if (!skills.length) return <span className="text-text-faded">{EMPTY}</span>;
  return (
    <div className="flex flex-wrap gap-0.5">
      {skills.map((s, i) => (
        <span key={i} {...(s.talent ? dicaTalento(heroId, s.chave) : dicaHabilidade(s.chave))} className="rounded-sm">
          {s.img ? (
            <Image src={s.img} alt={t("buildSkillLevel", { level: i + 1, skill: s.dname })} width={22} height={22} unoptimized className="size-[22px] rounded-sm object-cover" />
          ) : (
            <span role="img" aria-label={t("buildSkillLevel", { level: i + 1, skill: s.dname })} className="flex size-[22px] items-center justify-center rounded-sm bg-gold/20 font-display text-[0.6rem] font-bold text-gold">T</span>
          )}
        </span>
      ))}
    </div>
  );
}

function ItemWithTime({ buy }: { buy: BuildPurchase }) {
  return (
    <div {...dicaItem(buy.chave)} className="flex shrink-0 flex-col items-center gap-0.5 rounded-sm">
      {buy.img ? (
        <Image src={buy.img} alt={buy.dname} width={34} height={25} unoptimized className="h-[25px] w-[34px] rounded-sm object-cover ring-1 ring-border-subtle" />
      ) : (
        <span className="h-[25px] w-[34px] rounded-sm bg-bg-deep" aria-hidden="true" />
      )}
      <span className="font-body text-[0.65rem] tabular-nums text-text-muted">{mmss(buy.t)}</span>
    </div>
  );
}

function PlayerRow({ p }: { p: PlayerFull }) {
  return (
    <tr className={cn(ROW, "align-top")}>
      <td className="py-2 pl-3 pr-2">
        <PlayerLabel p={p} />
      </td>
      <td className="px-2 py-2">
        <SkillIcons skills={p.skills} heroId={p.heroId} />
      </td>
      <td className="px-2 py-2">{p.boots ? <ItemWithTime buy={p.boots} /> : <span className="text-text-faded">{EMPTY}</span>}</td>
      <td className="px-2 py-2">
        {p.importantItems.length ? (
          <div className="flex flex-wrap gap-1.5">
            {p.importantItems.map((buy, i) => (
              <ItemWithTime key={i} buy={buy} />
            ))}
          </div>
        ) : (
          <span className="text-text-faded">{EMPTY}</span>
        )}
      </td>
      <td className="px-3 py-2">
        {p.neutralItem?.img ? (
          <span data-neutro {...dicaItem(p.neutralItem.chave)} className="block w-fit rounded-full">
            <Image src={p.neutralItem.img} alt={p.neutralItem.dname} width={30} height={30} unoptimized className="size-[30px] rounded-full object-cover ring-1 ring-gold/60" />
          </span>
        ) : (
          <span className="text-text-faded">{EMPTY}</span>
        )}
      </td>
    </tr>
  );
}

export function BuildsPanel({ players }: { players: PlayerFull[] }) {
  const t = useTranslations("scoreboard");
  const teams = splitTeams(players);
  return (
    <Panel className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] table-fixed border-collapse">
          <colgroup>
            <col className="w-56" />
            <col />
            <col className="w-16" />
            <col className="w-[36%]" />
            <col className="w-20" />
          </colgroup>
          <thead>
            <tr>
              {HEADERS.map((h, i) => (
                <th key={h} scope="col" className={cn(TH, "text-left", i === 0 ? "pl-3" : i === HEADERS.length - 1 && "pl-3")}>
                  {t(h)}
                </th>
              ))}
            </tr>
          </thead>
          {TEAMS.map((team) => (
            <tbody key={team} className="divide-y divide-border-subtle/40 border-t border-border-subtle/60">
              <TeamRow team={team} colSpan={HEADERS.length} />
              {teams[team].map((p) => (
                <PlayerRow key={p.slot} p={p} />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </Panel>
  );
}
