"use client";

// A fila da liga enchendo até 10, com as medalhas dos jogadores de exemplo da ilustração do balanceamento, e a
// partida encontrada quando fecha. Ilustração em laço; com menos movimento, fica parada na fila cheia.

import { useEffect, useMemo, useState } from "react";
import { Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { rankTierToDotaRank } from "@/lib/dota/rank-badges";
import { SEMENTE_PADRAO, jogadoresDeExemplo } from "@/lib/liga/divisao-exemplo";

export interface TextosDaFila {
  rotulo: string;
  deDez: string;
  encontrada: string;
  descricao: string;
}

/** Um passo a cada 550 ms: 10 para encher, 6 com a partida encontrada na tela. */
const PASSO_MS = 550;
const PASSOS = 17;

export function FilaAoVivo({ textos }: { textos: TextosDaFila }) {
  const jogadores = useMemo(() => jogadoresDeExemplo(SEMENTE_PADRAO), []);
  // null = parada na fila cheia (o servidor desenha assim, e assim fica com menos movimento).
  const [passo, setPasso] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setPasso((p) => ((p ?? 0) + 1) % PASSOS), PASSO_MS);
    return () => window.clearInterval(id);
  }, []);

  const cheios = passo === null ? 10 : Math.min(passo, 10);
  const fechou = cheios === 10;
  return (
    <figure data-liga-fila className="space-y-2">
      <figcaption className="sr-only">{textos.descricao}</figcaption>
      <div className="flex items-baseline justify-between gap-3" aria-hidden="true">
        <span className="font-display-condensed text-lg uppercase leading-none text-text-muted">{textos.rotulo}</span>
        {fechou ? (
          <span className="flex items-center gap-1.5 font-display-condensed text-lg uppercase leading-none text-play-primary motion-safe:animate-pulse">
            <Swords size={14} />
            {textos.encontrada}
          </span>
        ) : (
          <span className="font-display-condensed text-lg uppercase leading-none tabular-nums text-text-display">
            {cheios} <span className="text-text-muted">{textos.deDez}</span>
          </span>
        )}
      </div>
      <ol aria-hidden="true" className="grid grid-cols-10 gap-1">
        {jogadores.map((j, i) => {
          const rank = rankTierToDotaRank(j.rankTier, null) ?? "herald";
          return (
            <li
              key={j.id}
              className={cn(
                "flex aspect-square items-center justify-center rounded-sm border transition-colors [transition-duration:var(--motion-duration-standard)]",
                fechou ? "border-play-primary/70 bg-play-primary/10" : i < cheios ? "border-border-strong bg-bg-elevated" : "border-border-subtle bg-bg-deep/70"
              )}
            >
              {i < cheios && (
                <span className="motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-75 motion-safe:duration-200">
                  <DotaRankMedal rank={rank} size="xs" tooltip={false} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
