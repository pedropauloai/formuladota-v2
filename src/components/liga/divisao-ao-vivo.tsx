"use client";

// A ilustração viva do balanceamento: dez jogadores de exemplo (semente fixa), a busca passando pelas 126 divisões
// (o dourado é a melhor até ali, e os times ao lado se rearrumam junto) e a escolhida com a chance de vitória.
// A busca anda quando a ilustração aparece na tela; com menos movimento, abre direto no resultado.

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Shuffle } from "lucide-react";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import {
  SEMENTE_PADRAO,
  balancear,
  jogadoresDeExemplo,
  melhorAteCada,
  melhorSemARegra,
} from "@/lib/liga/divisao-exemplo";
import { preencher } from "@/lib/liga/preencher";
import { Grade, Jogador, Legenda, type TextosDaDivisao } from "./divisao-pecas";
import { Times } from "./divisao-times";

const TOTAL = 126;
const DURACAO_MS = 2600;

function useFormatos() {
  const locale = useLocale();
  return useMemo(() => {
    const numero = new Intl.NumberFormat(locale);
    const pct = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return { numero: (n: number) => numero.format(n), pct: (n: number) => pct.format(n) };
  }, [locale]);
}

/** Anda o cursor de 0 a 126 em DURACAO_MS a cada semente nova, a partir da primeira vez que a ilustração aparece. */
function useBusca(semente: number, alvo: React.RefObject<HTMLElement | null>) {
  const [cursor, setCursor] = useState(TOTAL);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = alvo.current;
    if (!el || visto) return;
    const obs = new IntersectionObserver(([e]) => e?.isIntersecting && setVisto(true), { threshold: 0.35 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [alvo, visto]);
  useEffect(() => {
    if (!visto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let quadro = 0;
    let inicio: number | null = null;
    // O primeiro quadro zera a busca e os seguintes andam pelo tempo: o estado só muda dentro do quadro.
    const passo = (agora: number) => {
      inicio ??= agora;
      const k = Math.min(TOTAL, Math.floor(((agora - inicio) / DURACAO_MS) * TOTAL));
      setCursor(k);
      if (k < TOTAL) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [semente, visto]);
  return cursor;
}

export function DivisaoAoVivo({ textos }: { textos: TextosDaDivisao }) {
  const formatos = useFormatos();
  const [semente, setSemente] = useState(SEMENTE_PADRAO);
  const b = useMemo(() => balancear(jogadoresDeExemplo(semente)), [semente]);
  const passos = useMemo(() => melhorAteCada(b), [b]);
  const semRegra = useMemo(() => melhorSemARegra(b), [b]);
  const raiz = useRef<HTMLDivElement>(null);
  const cursor = useBusca(semente, raiz);
  const terminou = cursor >= TOTAL;
  const indice = passos[cursor] ?? b.escolhida;
  const ordem = (id: number) => (id === b.maisFortes[0] ? 1 : id === b.maisFortes[1] ? 2 : null);
  const escolhida = b.divisoes[b.escolhida]!;
  const resumo = preencher(textos.resumo, {
    validas: b.validas,
    dif: formatos.numero(escolhida.diferenca),
    a: formatos.pct(b.chanceA),
    b: formatos.pct(b.chanceB),
  });

  return (
    <div ref={raiz} data-liga-divisao data-liga-semente={semente} className={cn(panel("neutral"), "space-y-5 p-4 md:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display-condensed text-lg uppercase leading-none text-text-muted">{textos.fila}</p>
        <button type="button" data-liga-sortear onClick={() => setSemente((s) => s + 1)} className={cn(plate({ kind: "ghost", small: true }), "gap-2")}>
          <Shuffle size={14} aria-hidden="true" />
          {textos.outra}
        </button>
      </div>
      <ol className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" aria-hidden="true">
        {b.jogadores.map((j) => (
          <li key={j.id}>
            <Jogador jogador={j} ordem={ordem(j.id)} textos={textos} numero={formatos.numero} />
          </li>
        ))}
      </ol>
      <div className="grid gap-6 border-t border-border-subtle pt-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-3">
          <p className="flex items-baseline justify-between gap-2 font-display-condensed text-lg uppercase leading-none">
            <span className="text-text-muted">{textos.divisoes}</span>
            <span className="tabular-nums text-text-faded">{Math.min(cursor, TOTAL)} / {TOTAL}</span>
          </p>
          <Grade b={b} cursor={cursor} melhorAteAgora={indice} semRegra={semRegra} terminou={terminou} />
          <Legenda textos={textos} mostrarSemRegra={semRegra !== b.escolhida} />
        </div>
        <Times b={b} indice={indice} textos={textos} formatos={formatos} />
      </div>
      <p className={cn("font-body text-sm leading-relaxed text-text-body transition-opacity", terminou ? "opacity-100" : "opacity-0")} aria-live="polite">
        {terminou ? resumo : ""}
      </p>
      <p className="font-body text-xs text-text-faded">{textos.exemplo}</p>
    </div>
  );
}
