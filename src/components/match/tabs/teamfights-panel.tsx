// Aba Teamfights: cada luta com o minuto, as mortes, o ouro que cada time ganhou ou perdeu e quem lucrou. A barra
// mostra o saldo da luta: cresce para a esquerda em verde quando os Iluminados lucram e para a direita em vermelho
// quando são os Temidos (os Iluminados ficam à esquerda em toda a página).

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import type { TeamfightView } from "@/lib/dota/match-objectives";
import { EMPTY, NUM, ROW, TH } from "@/components/match/shared";
import { TEAM_FILL, TEAM_NAME_KEY, TEAM_TEXT, type Team } from "@/components/match/team";

function fmtSigned(n: number): string {
  return `${n >= 0 ? "+" : ""}${Math.round((n / 1000) * 10) / 10}k`;
}

function SwingBar({ net, max }: { net: number; max: number }) {
  const width = `${Math.round((Math.abs(net) / Math.max(1, max)) * 50)}%`;
  const side = net >= 0 ? "right-1/2" : "left-1/2";
  return (
    <span aria-hidden="true" className="relative block h-2 w-full rounded-sm bg-bg-deep">
      <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
      {net !== 0 && <span className={cn("absolute inset-y-0", side, net > 0 ? TEAM_FILL.radiant : TEAM_FILL.dire)} style={{ width }} />}
    </span>
  );
}

function FightRow({ f, max }: { f: TeamfightView; max: number }) {
  const t = useTranslations("scoreboard");
  const net = f.radiantGold - f.direGold;
  const winner: Team | null = net > 0 ? "radiant" : net < 0 ? "dire" : null;
  const when = f.startMin === f.endMin ? t("durationMin", { min: f.startMin }) : t("tfWindow", { start: f.startMin, end: f.endMin });
  return (
    <tr className={ROW}>
      <td className="whitespace-nowrap py-2 pl-4 pr-2 font-body text-sm font-semibold tabular-nums text-text-display">{when}</td>
      <td className={cn(NUM, "text-text-body")}>{f.deaths}</td>
      <td className={cn(NUM, TEAM_TEXT.radiant)}>{fmtSigned(f.radiantGold)}</td>
      <td className={cn(NUM, TEAM_TEXT.dire)}>{fmtSigned(f.direGold)}</td>
      <td className="px-4 py-2">
        <span className="flex items-center gap-4">
          <span className="min-w-0 max-w-[28rem] flex-1">
            <SwingBar net={net} max={max} />
          </span>
          <span className={cn("w-24 shrink-0 font-display text-xs font-semibold uppercase tracking-[0.12em]", winner ? TEAM_TEXT[winner] : "text-text-faded")}>
            {winner ? t(TEAM_NAME_KEY[winner]) : EMPTY}
          </span>
        </span>
      </td>
    </tr>
  );
}

export function TeamfightsPanel({ teamfights }: { teamfights: TeamfightView[] }) {
  const t = useTranslations("scoreboard");
  if (!teamfights.length) {
    return (
      <Panel className="px-5 py-4">
        <p className="font-body text-sm text-text-muted">{t("teamfightsEmpty")}</p>
      </Panel>
    );
  }
  const max = Math.max(1, ...teamfights.map((f) => Math.abs(f.radiantGold - f.direGold)));
  return (
    <Panel className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed border-collapse">
          <colgroup>
            <col className="w-32" />
            <col className="w-20" />
            <col className="w-44" />
            <col className="w-44" />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-border-subtle/60">
              <th scope="col" className={cn(TH, "pl-4 text-left")}>{t("tfMatchup")}</th>
              <th scope="col" className={cn(TH, "text-right")}>{t("tfDeaths")}</th>
              <th scope="col" className={cn(TH, "text-right")}>{t("tfGoldRadiant")}</th>
              <th scope="col" className={cn(TH, "text-right")}>{t("tfGoldDire")}</th>
              <th scope="col" className={cn(TH, "pl-4 text-left")}>{t("tfAdvantage")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/40">
            {teamfights.map((f, i) => (
              <FightRow key={i} f={f} max={max} />
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
