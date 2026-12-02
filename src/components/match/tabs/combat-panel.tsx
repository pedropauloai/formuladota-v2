// Aba Combate: o dano causado e recebido, a cura, o maior golpe, o melhor multi-kill e a maior sequência de cada
// jogador, e a matriz de quem matou quem (a casa acende na cor de quem matou, mais forte quanto mais abates).

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { PlayerFull } from "@/lib/dota/match-stats";
import { EMPTY, PANEL_TITLE, StatTable, fmtK, splitTeams, type StatColumn } from "@/components/match/shared";
import type { Team } from "@/components/match/team";

const COLUMNS: StatColumn[] = [
  { labelKey: "colCombatHeroDmg", dica: "heroDamage", render: (p) => fmtK(p.combat.heroDamage), accent: "text-brand-text" },
  { labelKey: "colCombatDmgTaken", dica: "damageTaken", render: (p) => fmtK(p.combat.damageTaken) },
  { labelKey: "colCombatHealing", dica: "heroHealing", render: (p) => fmtK(p.combat.heroHealing), accent: "text-play-primary" },
  { labelKey: "colCombatMaxHit", dica: "maxHit", render: (p) => fmtK(p.combat.maxHeroHit) },
  { labelKey: "colCombatHeroHits", dica: "heroHits", render: (p) => p.combat.heroHits },
  { labelKey: "colCombatMultiKill", dica: "multiKill", render: (p) => (p.combat.bestMultiKill > 1 ? `${p.combat.bestMultiKill}x` : EMPTY) },
  { labelKey: "colCombatStreak", dica: "killStreak", render: (p) => (p.combat.bestKillStreak > 2 ? p.combat.bestKillStreak : EMPTY) },
];

// A casa acende na cor do time de quem matou.
const KILL_TINT: Record<Team, string> = { radiant: "var(--color-play-primary)", dire: "var(--color-brand-primary)" };

function HeroIcon({ p }: { p: PlayerFull }) {
  return p.heroIcon ? (
    <span {...dicaHeroi(p.heroId)} className="block rounded-sm">
      <Image src={p.heroIcon} alt={p.heroName} width={26} height={26} unoptimized className="size-[26px] rounded-sm object-cover" />
    </span>
  ) : (
    <span className="block size-[26px] rounded-sm bg-bg-elevated" aria-hidden="true" />
  );
}

// Matriz de abates: as linhas são quem matou (um time), as colunas, quem morreu (o outro).
function KillMatrix({ attackers, victims, title }: { attackers: PlayerFull[]; victims: PlayerFull[]; title: string }) {
  const max = Math.max(1, ...attackers.flatMap((a) => victims.map((v) => a.killsVsEnemies[v.slot] ?? 0)));
  return (
    <div className="min-w-0">
      <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{title}</h3>
      <table className="border-separate border-spacing-1">
        <thead>
          <tr>
            <td />
            {victims.map((v) => (
              <th key={v.slot} scope="col">
                <HeroIcon p={v} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {attackers.map((a) => (
            <tr key={a.slot}>
              <th scope="row">
                <HeroIcon p={a} />
              </th>
              {victims.map((v) => {
                const k = a.killsVsEnemies[v.slot] ?? 0;
                const tint = `color-mix(in oklab, ${KILL_TINT[a.team]} ${Math.round(12 + (k / max) * 48)}%, transparent)`;
                return (
                  <td key={v.slot} className="size-[34px] rounded-sm bg-bg-deep/60 text-center font-body text-sm font-semibold tabular-nums text-text-display" style={k > 0 ? { backgroundColor: tint } : undefined}>
                    {k > 0 ? k : <span className="text-text-faded/50">·</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CombatPanel({ players }: { players: PlayerFull[] }) {
  const t = useTranslations("scoreboard");
  const { radiant, dire } = splitTeams(players);
  const rad = t("teamRadiant");
  const dir = t("teamDire");
  return (
    <div className="flex flex-col gap-4">
      <StatTable players={players} columns={COLUMNS} numCol="w-28" />
      <Panel as="section" className="p-4">
        <h2 className={PANEL_TITLE}>{t("killMatrixTitle")}</h2>
        <div className="mt-3 flex flex-wrap gap-x-12 gap-y-6">
          <KillMatrix attackers={radiant} victims={dire} title={t("combatOver", { a: rad, b: dir })} />
          <KillMatrix attackers={dire} victims={radiant} title={t("combatOver", { a: dir, b: rad })} />
        </div>
      </Panel>
    </div>
  );
}
