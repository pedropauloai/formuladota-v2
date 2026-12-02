"use client";

// Os dois times da divisão que a ilustração mostra (a melhor até onde a busca andou) e a barra da chance de vitória.

import { cn } from "@/lib/utils";
import { chanceDeVitoria, type Balanceamento } from "@/lib/liga/divisao-exemplo";
import { preencher } from "@/lib/liga/preencher";
import { Jogador, type TextosDaDivisao } from "./divisao-pecas";

interface Formatos {
  numero: (n: number) => string;
  pct: (n: number) => string;
}

function Time({
  b,
  ids,
  titulo,
  cor,
  textos,
  formatos,
}: {
  b: Balanceamento;
  ids: number[];
  titulo: string;
  cor: string;
  textos: TextosDaDivisao;
  formatos: Formatos;
}) {
  const porId = new Map(b.jogadores.map((j) => [j.id, j]));
  const time = ids.map((id) => porId.get(id)!).sort((x, y) => y.forca - x.forca);
  const media = time.reduce((s, j) => s + j.forca, 0) / time.length;
  const ordem = (id: number) => (id === b.maisFortes[0] ? 1 : id === b.maisFortes[1] ? 2 : null);
  return (
    <div className="space-y-2">
      <p className="flex items-baseline justify-between gap-2">
        <span className={cn("font-display-condensed text-xl uppercase leading-none", cor)}>{titulo}</span>
        <span className="font-mono text-xs tabular-nums text-text-faded">{formatos.numero(Math.round(media))}</span>
      </p>
      <div className="grid grid-cols-5 gap-1">
        {time.map((j) => (
          <Jogador key={j.id} jogador={j} ordem={ordem(j.id)} textos={textos} numero={formatos.numero} />
        ))}
      </div>
    </div>
  );
}

export function Times({
  b,
  indice,
  textos,
  formatos,
}: {
  b: Balanceamento;
  indice: number;
  textos: TextosDaDivisao;
  formatos: Formatos;
}) {
  const divisao = b.divisoes[indice]!;
  const forca = new Map(b.jogadores.map((j) => [j.id, j.forca]));
  const media = (ids: number[]) => ids.reduce((s, id) => s + (forca.get(id) ?? 0), 0) / ids.length;
  const chanceA = chanceDeVitoria(media(divisao.timeA), media(divisao.timeB));
  return (
    <div className="space-y-4" data-liga-times>
      <div className="grid gap-4 sm:grid-cols-2">
        <Time b={b} ids={divisao.timeA} titulo={textos.iluminados} cor="text-play-primary" textos={textos} formatos={formatos} />
        <Time b={b} ids={divisao.timeB} titulo={textos.temidos} cor="text-brand-primary" textos={textos} formatos={formatos} />
      </div>
      <div className="space-y-1.5">
        <p className="flex items-baseline justify-between font-display-condensed text-base uppercase leading-none">
          <span className="tabular-nums text-play-primary">{formatos.pct(chanceA)}</span>
          <span className="text-text-muted">{textos.chance}</span>
          <span className="tabular-nums text-brand-primary">{formatos.pct(1 - chanceA)}</span>
        </p>
        <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-sm bg-bg-deep ring-1 ring-inset ring-border-subtle">
          <span
            className="h-full bg-play-primary transition-[width] [transition-duration:var(--motion-duration-standard)] motion-reduce:transition-none"
            style={{ width: `${chanceA * 100}%` }}
          />
          <span className="h-full flex-1 bg-brand-primary" />
        </div>
        <p className="text-center font-body text-xs text-text-muted" data-liga-diferenca={divisao.diferenca}>
          {preencher(textos.diferenca, { n: formatos.numero(divisao.diferenca) })}
        </p>
      </div>
    </div>
  );
}
