"use client";

// PROTÓTIPO: o palco comum às três direções. Cabeçalho com a ideia, a escala de raridade e o custo;
// a vitrine dos 10 itens; e os quatro lugares do site onde o cosmético aparece.

import { cn } from "@/lib/utils";
import { panel, v2Page } from "@/components/v2";
import { ITENS, RARIDADES, ROTULO_ESPACO, ROTULO_RARIDADE, type Kit } from "./amostra";
import { CartaoPerfil, ColunaAmigos, Placar, Sala } from "./palco-lugares";
import { Medidor } from "./medidor";

/** Brasão do Battlepass: hexágono com o cume, a marca do exclusivo nas três direções. */
export function BrasaoPasse({ tamanho = 14, className }: { tamanho?: number; className?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 1.8 21.2 7v10L12 22.2 2.8 17V7Z" fill="#621010" stroke="#e3cf9e" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="m6.8 15.2 5.2-6.6 5.2 6.6h-3.1L12 12.9l-2.1 2.3Z" fill="#f0e6cf" />
    </svg>
  );
}

function Cabecalho({ kit }: { kit: Kit }) {
  const m = kit.medido;
  return (
    <header data-lugar="cabecalho" className={cn(panel("neutral"), "grid grid-cols-[minmax(0,1.05fr)_minmax(0,2fr)_minmax(0,0.8fr)] gap-5 p-4")}>
      <div className="min-w-0 space-y-1.5">
        <h1 className="font-display-condensed text-[2.5rem] uppercase leading-none text-text-display">
          {kit.direcao.toUpperCase()} · {kit.nome}
        </h1>
        <p className="text-sm leading-snug text-text-body">{kit.ideia}</p>
        <p className="text-xs leading-snug text-text-faded">{kit.tecnica}</p>
      </div>
      <div className="min-w-0 space-y-2">
        <ol className="grid grid-cols-5 gap-2">
          {RARIDADES.map((r) => (
            <li key={r} className="flex min-w-0 flex-col items-center gap-1 text-center">
              <span className="flex h-14 w-full items-center justify-center">
                <kit.Escala raridade={r} />
              </span>
              <span className="font-display text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-text-display">{ROTULO_RARIDADE[r]}</span>
              <span className="text-[11px] leading-tight text-text-muted">{kit.escala[r]}</span>
            </li>
          ))}
        </ol>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-text-body">
          <BrasaoPasse className="mt-px shrink-0" />
          <span>
            <b className="font-semibold text-gold-bright">Battlepass:</b> {kit.passe}
          </span>
        </p>
        <p className="text-xs leading-snug text-text-body">
          <b className="font-semibold text-gold-bright">Na sala:</b> {kit.naSala}
        </p>
      </div>
      <div className="min-w-0 space-y-2 border-l border-white/10 pl-4">
        <div className="flex gap-5">
          <p className="leading-none">
            <span className="block font-display-condensed text-[2.6rem] tabular-nums text-gold">{kit.webgl}</span>
            <span className="font-display text-[0.68rem] uppercase tracking-[0.1em] text-text-faded">WebGL por tela</span>
          </p>
          <p className="leading-none">
            <span className="block whitespace-nowrap font-display-condensed text-[2.6rem] tabular-nums text-gold">{m ? m.fps : "—"}</span>
            <span className="font-display text-[0.68rem] uppercase tracking-[0.1em] text-text-faded">FPS medido</span>
          </p>
        </div>
        <p className="text-[11px] leading-snug text-text-muted">
          {m
            ? `${m.avatares} avatares na tela. ${m.fps3440} FPS em 3440x1440; ${m.fpsLento} FPS com a CPU 4x mais lenta; ${m.ms} ms de trabalho da página por quadro. Mediana de 4 rodadas no Chrome com RTX 2080 SUPER em ${m.data}, com a máquina dividida com outras sessões.`
            : "Medição pendente."}
        </p>
        <Medidor />
      </div>
    </header>
  );
}

function Vitrine({ kit }: { kit: Kit }) {
  return (
    <section data-lugar="vitrine" className="grid grid-cols-10 gap-2">
      {ITENS.map((item) => (
        <article key={item.id} data-item={item.id} className={cn(panel("neutral"), "flex min-w-0 flex-col gap-1.5 p-2", item.passe && "ring-1 ring-brand-primary/60")}>
          <div className="relative flex h-[88px] items-center justify-center overflow-hidden rounded-sm bg-bg-deep/70">
            <kit.Previa item={item} />
          </div>
          <p className="truncate font-display text-[13px] font-semibold leading-tight text-text-display" title={kit.nomes[item.id]}>
            {kit.nomes[item.id]}
          </p>
          <p className="flex items-center justify-between gap-1 font-display text-[0.66rem] uppercase tracking-[0.08em] text-text-faded">
            <span className="truncate">{ROTULO_ESPACO[item.espaco]}</span>
            <span className="shrink-0 text-text-body">{ROTULO_RARIDADE[item.raridade]}</span>
          </p>
          {item.passe && (
            <p className="flex items-center gap-1 font-display text-[0.66rem] font-semibold uppercase tracking-[0.08em] text-brand-text">
              <BrasaoPasse tamanho={12} /> Battlepass
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

export function Palco({ kit }: { kit: Kit }) {
  return (
    <div data-direcao={kit.direcao} className={cn(v2Page, "min-h-full p-5 pb-24")}>
      <div className="mx-auto flex max-w-[1900px] items-stretch gap-4">
        <ColunaAmigos kit={kit} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Cabecalho kit={kit} />
          <Vitrine kit={kit} />
          <div className="flex items-start gap-3">
            <Sala kit={kit} />
            <CartaoPerfil kit={kit} />
          </div>
          <Placar kit={kit} />
        </div>
      </div>
    </div>
  );
}
