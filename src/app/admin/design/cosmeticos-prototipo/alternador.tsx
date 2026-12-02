"use client";

// PROTÓTIPO: barra flutuante que troca a direção (?v=a|b|c), pelas setas da barra ou do teclado.
// Fica clara e de alto contraste de propósito, para nunca ser confundida com a arte avaliada.

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Direcao } from "./amostra";

const ORDEM: Direcao[] = ["a", "b", "c"];

export function Alternador({ atual, nomes }: { atual: Direcao; nomes: Record<Direcao, string> }) {
  const router = useRouter();
  const pathname = usePathname();
  const indice = ORDEM.indexOf(atual);

  function ir(passo: number) {
    const proxima = ORDEM[(indice + passo + ORDEM.length) % ORDEM.length] ?? "a";
    router.replace(`${pathname}?v=${proxima}`, { scroll: false });
  }

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "ArrowLeft") ir(-1);
      if (e.key === "ArrowRight") ir(1);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  return (
    <div
      data-alternador
      className="fixed bottom-[62px] left-1/2 z-[var(--z-system)] flex -translate-x-1/2 items-center gap-1 rounded-full bg-white px-1.5 py-1 text-neutral-900 shadow-[0_8px_30px_rgba(0,0,0,0.55)]"
    >
      <button type="button" onClick={() => ir(-1)} aria-label="Direção anterior" className="flex size-8 items-center justify-center rounded-full hover:bg-neutral-200">
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span className="min-w-56 px-2 text-center font-body text-sm font-semibold tabular-nums">
        {atual.toUpperCase()} · {nomes[atual]} <span className="font-normal text-neutral-500">({indice + 1} de 3)</span>
      </span>
      <button type="button" onClick={() => ir(1)} aria-label="Próxima direção" className="flex size-8 items-center justify-center rounded-full hover:bg-neutral-200">
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
