// A caixinha de um acontecimento da linha do tempo, no mesmo desenho das outras dicas: o ícone do acontecimento,
// o nome do jogo e o minuto, e embaixo quem, quanto e o que veio junto, com o rostinho de cada herói no texto.

/* eslint-disable @next/next/no-img-element -- rostinho do herói da CDN da Valve dentro da caixinha, sem otimização. */

import { Fragment } from "react";
import { Castle, Crown, Gem, Orbit, RotateCcw, Shield, Sparkles, Swords, TowerControl, type LucideIcon } from "lucide-react";
import type { DicaEvento, HeroiNoEvento, IconeEvento, LinhaEvento, SimboloEvento } from "@/lib/dota/dicas/tipos";
import { cn } from "@/lib/utils";
import { Cabecalho, Icone, Secao, imagemItem } from "./pecas";

const TEXTO = "font-body text-[0.8125rem] leading-[1.5] text-text-muted";
const ROTULO = "font-display text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-text-faded";
const TIME_TEXTO = { radiant: "text-play-primary", dire: "text-brand-text" } as const;
const COR = /^#[0-9a-f]{6}$/i;

const SIMBOLO: Record<SimboloEvento, LucideIcon> = {
  torre: TowerControl,
  quartel: Castle,
  ancestral: Crown,
  roshan: Shield,
  tormenta: Gem,
  batalha: Swords,
  portal: Orbit,
  recompra: RotateCcw,
  runa: Sparkles,
};

function IconeDoEvento({ icone, cor }: { icone: IconeEvento | null; cor?: string }) {
  if (!icone) return null;
  if ("heroi" in icone) return icone.heroi.icone ? <Icone src={icone.heroi.icone} className="size-10" /> : null;
  if ("item" in icone) return <Icone src={imagemItem(icone.item)} className="h-[30px] w-10" />;
  const Simbolo = SIMBOLO[icone.simbolo];
  const corDoJogo = cor && COR.test(cor) ? cor : undefined;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-bg-deep shadow-[0_0_0_1px_rgba(0,0,0,0.6)]">
      <Simbolo
        size={20}
        strokeWidth={2.25}
        aria-hidden="true"
        className={corDoJogo ? undefined : icone.time ? TIME_TEXTO[icone.time] : "text-gold-bright"}
        style={corDoJogo ? { color: corDoJogo } : undefined}
      />
    </span>
  );
}

function Heroi({ heroi }: { heroi: HeroiNoEvento }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap align-bottom">
      {heroi.icone && <img src={heroi.icone} alt="" className="size-4 rounded-[2px]" />}
      <span className={cn("font-semibold", heroi.time ? TIME_TEXTO[heroi.time] : "text-text-display")}>{heroi.nome}</span>
    </span>
  );
}

function Linha({ linha }: { linha: LinhaEvento }) {
  if ("frase" in linha) {
    return (
      <p className={TEXTO}>
        {linha.frase.map((p, i) => (typeof p === "string" ? <Fragment key={i}>{p}</Fragment> : <Heroi key={i} heroi={p} />))}
      </p>
    );
  }
  if ("valor" in linha) {
    return (
      <p className="flex items-baseline justify-between gap-4">
        <span className={ROTULO}>{linha.rotulo}</span>
        <span className={cn("font-body text-[0.8125rem] font-semibold tabular-nums", linha.forte ? "text-gold" : "text-text-display")}>{linha.valor}</span>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <span className={cn(ROTULO, TIME_TEXTO[linha.time])}>{linha.rotulo}</span>
      {linha.herois.length > 0 ? (
        <span className="flex flex-wrap gap-x-2.5 gap-y-1 font-body text-[0.8125rem]">
          {linha.herois.map((h, i) => (
            <Heroi key={i} heroi={h} />
          ))}
        </span>
      ) : (
        <span className="font-body text-[0.8125rem] text-text-faded">{linha.vazio}</span>
      )}
    </div>
  );
}

export function ConteudoEvento({ dica }: { dica: DicaEvento }) {
  const tempo = dica.tempo ? (
    <span className="shrink-0 self-start whitespace-nowrap pt-0.5 font-display-condensed text-lg leading-none tabular-nums text-text-muted">{dica.tempo}</span>
  ) : undefined;
  return (
    <>
      <div className="p-3">
        <Cabecalho icone={<IconeDoEvento icone={dica.icone} cor={dica.cor} />} nome={dica.titulo} lado={tempo} />
      </div>
      {dica.secoes.map((secao, i) => (
        <Secao key={i} className="flex flex-col gap-1.5">
          {secao.map((linha, j) => (
            <Linha key={j} linha={linha} />
          ))}
        </Secao>
      ))}
    </>
  );
}
