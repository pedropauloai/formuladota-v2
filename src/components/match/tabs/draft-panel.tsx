// Aba Draft: a ordem das escolhas e dos banimentos de cada time, lado a lado (Iluminados à esquerda). O banido
// fica apagado e em cinza, com a etiqueta.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel, plate } from "@/components/v2";
import type { DraftPick } from "@/lib/dota/match-objectives";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { TeamHeading } from "@/components/match/shared";
import type { Team } from "@/components/match/team";

function PickRow({ p }: { p: DraftPick }) {
  const t = useTranslations("scoreboard");
  return (
    <li className="flex items-center gap-3 px-3 py-1.5">
      <span className="w-6 shrink-0 text-right font-display-condensed text-lg leading-none tabular-nums text-gold">{p.order + 1}</span>
      {p.heroIcon ? (
        <span {...dicaHeroi(p.heroId)} className="shrink-0 rounded-sm">
          <Image src={p.heroIcon} alt={p.isPick ? p.heroName : `${p.heroName}, ${t("draftBanFull")}`} width={32} height={32} unoptimized className={cn("size-8 rounded-sm object-cover", !p.isPick && "opacity-50 grayscale")} />
        </span>
      ) : (
        <span className="size-8 rounded-sm bg-bg-elevated" aria-hidden="true" />
      )}
      <span className={cn("min-w-0 truncate font-body text-sm font-medium", p.isPick ? "text-text-display" : "text-text-faded")}>{p.heroName}</span>
      {!p.isPick && <span className={cn(plate({ kind: "tag" }), "ml-auto")}>{t("draftBan")}</span>}
    </li>
  );
}

function TeamDraft({ picks, team }: { picks: DraftPick[]; team: Team }) {
  const t = useTranslations("scoreboard");
  return (
    <Panel as="section" className="h-full overflow-hidden">
      <TeamHeading team={team} />
      {picks.length ? (
        <ol className="divide-y divide-border-subtle/40 py-1">
          {picks.map((p, i) => (
            <PickRow key={i} p={p} />
          ))}
        </ol>
      ) : (
        <p className="px-3 py-4 font-body text-sm text-text-muted">{t("draftEmpty")}</p>
      )}
    </Panel>
  );
}

export function DraftPanel({ radiant, dire }: { radiant: DraftPick[]; dire: DraftPick[] }) {
  const t = useTranslations("scoreboard");
  if (!radiant.length && !dire.length) {
    return (
      <Panel className="px-5 py-4">
        <p className="font-body text-sm text-text-muted">{t("draftEmptyLong")}</p>
      </Panel>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <TeamDraft picks={radiant} team="radiant" />
      <TeamDraft picks={dire} team="dire" />
    </div>
  );
}
