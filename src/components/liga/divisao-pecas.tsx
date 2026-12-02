"use client";

// As peças da ilustração do balanceamento: a medalha com a força de cada jogador, a grade das 126 divisões (verde
// separa os dois mais fortes, vermelha junta, a dourada é a escolhida) e os dois times com a chance de vitória.

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { rankTierToDotaRank } from "@/lib/dota/rank-badges";
import type { Balanceamento, JogadorDeExemplo } from "@/lib/liga/divisao-exemplo";

export interface TextosDaDivisao {
  fila: string;
  divisoes: string;
  valida: string;
  invalida: string;
  escolhida: string;
  semRegra: string;
  iluminados: string;
  temidos: string;
  chance: string;
  /** Moldes com {chave}, preenchidos no navegador. */
  diferenca: string;
  outra: string;
  forte1: string;
  forte2: string;
  forteDica: string;
  exemplo: string;
  resumo: string;
}

export function Jogador({
  jogador,
  ordem,
  textos,
  numero,
}: {
  jogador: JogadorDeExemplo;
  /** 1 ou 2 para os dois mais fortes. */
  ordem: 1 | 2 | null;
  textos: TextosDaDivisao;
  numero: (n: number) => string;
}) {
  const estrelas = jogador.rankTier >= 80 ? undefined : jogador.rankTier % 10;
  return (
    <div
      data-liga-jogador={jogador.id}
      className={cn(
        "relative flex flex-col items-center gap-0.5 rounded-sm border px-1 pb-1 pt-1.5",
        ordem ? "border-gold/70 bg-gold/10 shadow-[0_0_14px_var(--fd-raw-gold-glow)]" : "border-border-subtle bg-bg-deep/60"
      )}
    >
      {ordem && (
        <span
          title={textos.forteDica.replace("{ordem}", ordem === 1 ? textos.forte1 : textos.forte2)}
          className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-sm bg-gold px-1 font-display text-[0.65rem] font-bold leading-4 text-bg-deep"
        >
          {ordem === 1 ? textos.forte1 : textos.forte2}
        </span>
      )}
      <DotaRankMedal rank={rankTierToDotaRank(jogador.rankTier, null) ?? "herald"} stars={estrelas} size="md" tooltip={false} />
      <span className={cn("font-mono text-xs tabular-nums", ordem ? "text-gold" : "text-text-muted")}>{numero(jogador.forca)}</span>
    </div>
  );
}

function corDaCasa(b: Balanceamento, i: number, maior: number, revelada: boolean): CSSProperties | undefined {
  if (!revelada) return undefined;
  const d = b.divisoes[i]!;
  if (!d.separaOsDoisMaisFortes) return { backgroundColor: "color-mix(in oklab, var(--color-brand-primary) 38%, transparent)" };
  const equilibrio = maior > 0 ? 1 - d.diferenca / maior : 1;
  const forca = Math.round(18 + equilibrio * 62);
  return { backgroundColor: `color-mix(in oklab, var(--color-play-primary) ${forca}%, transparent)` };
}

export function Grade({
  b,
  cursor,
  melhorAteAgora,
  semRegra,
  terminou,
}: {
  b: Balanceamento;
  /** Até onde a busca já passou (126 = terminou). */
  cursor: number;
  melhorAteAgora: number;
  semRegra: number;
  terminou: boolean;
}) {
  const maior = Math.max(...b.divisoes.map((d) => d.diferenca));
  return (
    <ol aria-hidden="true" data-liga-grade className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-[3px]">
      {b.divisoes.map((d, i) => {
        const revelada = i < cursor;
        return (
          <li
            key={d.timeA.join("-")}
            style={corDaCasa(b, i, maior, revelada)}
            className={cn(
              "aspect-square rounded-[2px]",
              !revelada && "bg-bg-deep ring-1 ring-inset ring-border-subtle",
              i === cursor && !terminou && "ring-2 ring-text-display",
              i === melhorAteAgora && revelada && "bg-gold! ring-2 ring-gold-bright shadow-[0_0_10px_var(--fd-raw-gold-glow)]",
              terminou && i === semRegra && semRegra !== melhorAteAgora && "ring-2 ring-brand-primary"
            )}
          />
        );
      })}
    </ol>
  );
}

export function Legenda({ textos, mostrarSemRegra }: { textos: TextosDaDivisao; mostrarSemRegra: boolean }) {
  const item = "flex items-center gap-1.5 font-body text-xs text-text-muted";
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      <li className={item}>
        <span aria-hidden="true" className="size-3 rounded-[2px] bg-play-primary/70" />
        {textos.valida}
      </li>
      <li className={item}>
        <span aria-hidden="true" className="size-3 rounded-[2px] bg-brand-primary/40" />
        {textos.invalida}
      </li>
      <li className={item}>
        <span aria-hidden="true" className="size-3 rounded-[2px] bg-gold ring-1 ring-gold-bright" />
        {textos.escolhida}
      </li>
      {mostrarSemRegra && (
        <li className={item}>
          <span aria-hidden="true" className="size-3 rounded-[2px] ring-2 ring-inset ring-brand-primary" />
          {textos.semRegra}
        </li>
      )}
    </ul>
  );
}
