"use client";

// Minimapa de visão: o mapa do Dota com os wards plantados na posição real (obs_log e sen_log). Verde é dos
// Iluminados, vermelho dos Temidos; círculo cheio é observadora, losango vazado é sentinela. As placas de filtro
// ligam e desligam tipo e time; ao lado do mapa vem o que a página manda (o resumo de visão).

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel, plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";
import type { Ward } from "@/lib/dota/match-vision";
import { TEAM_BORDER, TEAM_FILL } from "@/components/match/team";

function WardDot({ w }: { w: Ward }) {
  const t = useTranslations("scoreboard");
  const title = `${w.isObs ? t("wardObserver") : t("wardSentry")} · ${w.heroName} · ${t("durationMin", { min: w.placedMin })}`;
  return (
    <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${w.leftPct}%`, top: `${w.topPct}%` }} title={title}>
      {w.isObs ? (
        <span className={cn("block size-2.5 rounded-full ring-1 ring-bg-deep/70", TEAM_FILL[w.team])} />
      ) : (
        <span className={cn("block size-2.5 rotate-45 border-2 bg-bg-deep/30", TEAM_BORDER[w.team])} />
      )}
    </span>
  );
}

function Toggle({ pressed, onToggle, children }: { pressed: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onToggle} className={cn(plate({ kind: "tab" }), "min-h-8 gap-2 px-3 text-sm", !pressed && "opacity-55")}>
      {children}
    </button>
  );
}

export function VisionMap({ wards, minimap, children }: { wards: Ward[]; minimap: string; children?: ReactNode }) {
  const t = useTranslations("scoreboard");
  const play = useSound();
  const [show, setShow] = useState({ obs: true, sen: true, radiant: true, dire: true });
  const flip = (key: keyof typeof show) => {
    play("click");
    setShow((s) => ({ ...s, [key]: !s[key] }));
  };
  const visible = wards.filter((w) => (w.isObs ? show.obs : show.sen) && (w.team === "radiant" ? show.radiant : show.dire));
  const obsCount = wards.filter((w) => w.isObs).length;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[26rem_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]">
      <Panel className="p-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-sm">
          <Image src={minimap} alt={t("minimapAlt")} fill unoptimized className="object-cover" />
          {visible.map((w, i) => (
            <WardDot key={i} w={w} />
          ))}
        </div>
      </Panel>
      <div className="flex min-w-0 flex-col gap-4">
        <div role="group" aria-label={t("mapVisionTitle")} className="flex flex-wrap gap-1">
          <Toggle pressed={show.obs} onToggle={() => flip("obs")}>
            <span className="size-2.5 rounded-full bg-text-muted" aria-hidden="true" />
            {t("wardObsPlural", { count: obsCount })}
          </Toggle>
          <Toggle pressed={show.sen} onToggle={() => flip("sen")}>
            <span className="size-2.5 rotate-45 border-2 border-text-muted" aria-hidden="true" />
            {t("wardSenPlural", { count: wards.length - obsCount })}
          </Toggle>
          <Toggle pressed={show.radiant} onToggle={() => flip("radiant")}>
            <span className={cn("size-2.5 rounded-full", TEAM_FILL.radiant)} aria-hidden="true" />
            {t("teamRadiant")}
          </Toggle>
          <Toggle pressed={show.dire} onToggle={() => flip("dire")}>
            <span className={cn("size-2.5 rounded-full", TEAM_FILL.dire)} aria-hidden="true" />
            {t("teamDire")}
          </Toggle>
        </div>
        {children}
      </div>
    </div>
  );
}
