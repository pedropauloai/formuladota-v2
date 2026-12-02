"use client";

// Aba Presença: o mapa de calor de onde cada jogador esteve na fase de rota (lane_pos do OpenDota) sobre o
// minimapa, num canvas com mistura aditiva: quanto mais tempo numa região, mais quente. Ao lado, a escolha do
// jogador por time (herói, foto e nome) e a escala de cor.

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { Panel, plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";
import type { PlayerHeatmap, HeatCell } from "@/lib/dota/match-heatmap";
import { UserAvatar } from "@/components/ui/avatar";
import { TeamHeading } from "@/components/match/shared";
import type { Team } from "@/components/match/team";

const SIZE = 512; // resolução interna do canvas (o CSS estica para a largura)

// Escala do calor: verde (pouco tempo), amarelo e vermelho (muito). A legenda repete a mesma escala.
function colorFor(t: number): [number, number, number] {
  if (t < 0.5) return [Math.round((t / 0.5) * 255), 200, 40];
  return [255, Math.round(200 * (1 - (t - 0.5) / 0.5)), 30];
}
const SCALE = "linear-gradient(90deg, rgba(0,200,40,.7), rgba(255,200,40,.85), rgba(255,40,30,.95))";

function drawHeatmap(canvas: HTMLCanvasElement, cells: HeatCell[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.globalCompositeOperation = "lighter"; // soma onde as manchas se cruzam
  const radius = SIZE * 0.055;
  for (const c of cells) {
    const x = (c.leftPct / 100) * SIZE;
    const y = (c.topPct / 100) * SIZE;
    const [r, g, b] = colorFor(c.intensity);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(${r},${g},${b},${0.12 + c.intensity * 0.5})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function PlayerPick({ h, active, onPick }: { h: PlayerHeatmap; active: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onPick} className={cn(plate({ kind: "tab" }), "min-h-11 w-full justify-start gap-2 px-2 text-left normal-case tracking-normal")}>
      {h.heroIcon ? (
        <span {...dicaHeroi(h.heroId, { focavel: false })} className="shrink-0 rounded-sm">
          <Image src={h.heroIcon} alt={h.heroName} width={24} height={24} unoptimized className="block size-6 rounded-sm object-cover" />
        </span>
      ) : (
        <span className="size-6 shrink-0 rounded-sm bg-bg-elevated" />
      )}
      <UserAvatar src={h.playerAvatar ?? undefined} alt="" fallback={h.playerName.slice(0, 2).toUpperCase()} size="xs" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-sm font-medium text-text-display">{h.playerName}</span>
        <span className="block truncate font-body text-xs text-text-muted">{h.heroName}</span>
      </span>
    </button>
  );
}

function TeamPicks({ team, players, slot, onPick }: { team: Team; players: PlayerHeatmap[]; slot: number | null; onPick: (slot: number) => void }) {
  if (players.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <TeamHeading team={team} />
      <ul className="flex flex-col gap-1">
        {players.map((h) => (
          <li key={h.slot}>
            <PlayerPick h={h} active={h.slot === slot} onPick={() => onPick(h.slot)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HeatmapPanel({ heatmaps, minimap }: { heatmaps: PlayerHeatmap[]; minimap: string }) {
  const t = useTranslations("scoreboard");
  const play = useSound();
  const withData = heatmaps.filter((h) => h.hasData);
  const [slot, setSlot] = useState<number | null>(withData[0]?.slot ?? null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selected = withData.find((h) => h.slot === slot) ?? null;

  useEffect(() => {
    if (canvasRef.current && selected) drawHeatmap(canvasRef.current, selected.cells);
  }, [selected]);

  if (withData.length === 0) {
    return (
      <Panel className="px-5 py-10 text-center">
        <p className="font-body text-sm text-text-muted">{t("heatUnavailable")}</p>
      </Panel>
    );
  }

  const pick = (next: number) => {
    if (next !== slot) play("click");
    setSlot(next);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[26rem_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]">
      <Panel className="p-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-sm">
          <Image src={minimap} alt={t("minimapAlt")} fill unoptimized className="object-cover opacity-70" />
          <canvas ref={canvasRef} width={SIZE} height={SIZE} className="absolute inset-0 size-full" />
        </div>
      </Panel>
      <div className="flex min-w-0 flex-col gap-4">
        {selected && <Caption h={selected} />}
        <div role="group" aria-label={t("heatPickPlayer")} className="grid gap-3 sm:grid-cols-2">
          <TeamPicks team="radiant" players={withData.filter((h) => h.team === "radiant")} slot={slot} onPick={pick} />
          <TeamPicks team="dire" players={withData.filter((h) => h.team === "dire")} slot={slot} onPick={pick} />
        </div>
        <Legend />
      </div>
    </div>
  );
}

/** De quem é o mapa na tela: o nome, o herói e a fase que o dado cobre. */
function Caption({ h }: { h: PlayerHeatmap }) {
  const t = useTranslations("scoreboard");
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-display-condensed text-[1.6rem] uppercase leading-none text-text-display">{h.playerName}</span>
      <span className="font-body text-sm text-text-muted">{h.heroName}</span>
      <span className={plate({ kind: "tag" })}>{t("lanePhase")}</span>
    </p>
  );
}

function Legend() {
  const t = useTranslations("scoreboard");
  return (
    <div className="flex items-center gap-3 font-body text-xs text-text-muted">
      <span>{t("heatLess")}</span>
      <span className="h-2 flex-1 rounded-sm" style={{ background: SCALE }} />
      <span>{t("heatMore")}</span>
    </div>
  );
}
