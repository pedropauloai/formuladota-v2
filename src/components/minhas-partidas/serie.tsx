// Ouro e experiência por minuto nas últimas partidas, da mais antiga para a mais nova: duas linhas num SVG desenhado no
// servidor (sem script no navegador), e a vitória ou derrota de cada uma no pé. Partida sem o número quebra a linha.

import { cn } from "@/lib/utils";
import type { PontoDaSerie } from "@/lib/analise/tendencia";

const W = 960;
const H = 96;
const PE = 10;

function trechos(valores: (number | null)[], max: number): string[] {
  const passo = valores.length > 1 ? W / (valores.length - 1) : 0;
  const out: string[] = [];
  let atual: string[] = [];
  valores.forEach((v, i) => {
    if (v === null) {
      if (atual.length > 1) out.push(atual.join(" "));
      atual = [];
      return;
    }
    atual.push(`${(i * passo).toFixed(1)},${(H - PE - (v / max) * (H - PE - 4)).toFixed(1)}`);
  });
  if (atual.length > 1) out.push(atual.join(" "));
  return out;
}

export function SerieOuroXp({ pontos, rotulo, gpm, xpm }: { pontos: PontoDaSerie[]; rotulo: string; gpm: string; xpm: string }) {
  const max = Math.max(1, ...pontos.flatMap((p) => [p.gpm ?? 0, p.xpm ?? 0]));
  const passo = pontos.length > 1 ? W / (pontos.length - 1) : 0;
  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={rotulo} className="h-24 w-full overflow-visible">
        {trechos(pontos.map((p) => p.xpm), max).map((d) => (
          <polyline key={`x${d}`} points={d} fill="none" strokeWidth={1.5} className="stroke-text-muted" vectorEffect="non-scaling-stroke" />
        ))}
        {trechos(pontos.map((p) => p.gpm), max).map((d) => (
          <polyline key={`g${d}`} points={d} fill="none" strokeWidth={2} className="stroke-gold" vectorEffect="non-scaling-stroke" />
        ))}
        {pontos.map((p, i) => (
          <rect key={p.id} x={i * passo - 2} y={H - 4} width={4} height={4} className={cn(p.vitoria === true ? "fill-play-primary" : p.vitoria === false ? "fill-brand-primary" : "fill-text-faded")} />
        ))}
      </svg>
      <figcaption className="flex gap-4 font-body text-xs text-text-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4 bg-gold" />{gpm}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4 bg-text-muted" />{xpm}</span>
      </figcaption>
    </figure>
  );
}
