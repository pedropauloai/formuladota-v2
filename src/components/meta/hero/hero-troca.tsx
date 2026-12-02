"use client";

// A troca de herói na ficha: o nome e a foto do herói abrem a busca do site já filtrada em heróis, e a ficha avisa a
// busca qual herói, faixa, aba e função estão na tela, para o outro herói abrir do mesmo jeito (também pelo Ctrl+K).

import { useEffect, useId, type MouseEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { TrocaDeHeroi } from "@/lib/busca/troca-heroi";
import { abrirBusca, definirFicha } from "@/components/busca/busca-store";

export function FichaNaBusca({ heroId, troca }: { heroId: number; troca: TrocaDeHeroi }) {
  useEffect(() => {
    const ficha = { heroId, troca };
    definirFicha(ficha);
    return () => definirFicha(null);
  }, [heroId, troca]);
  return null;
}

// O foco volta sempre ao nome (o botão que o teclado e o leitor de tela conhecem), mesmo quando o clique foi na foto.
const abrirHerois = (e: MouseEvent<HTMLButtonElement>) =>
  abrirBusca("herois", document.querySelector<HTMLElement>('[data-troca-heroi="nome"]') ?? e.currentTarget);

/** O nome do herói (dentro do h1) vira o botão da troca, com a seta de quem abre uma lista. */
export function NomeDaTroca({ nome }: { nome: string }) {
  const t = useTranslations("busca");
  const descricao = useId();
  return (
    <>
      <button
        type="button"
        onClick={abrirHerois}
        aria-haspopup="dialog"
        aria-describedby={descricao}
        data-troca-heroi="nome"
        className="group inline-flex items-center gap-2 rounded-sm text-left uppercase outline-none transition-colors hover:text-gold-cream focus-visible:ring-2 focus-visible:ring-text-display"
      >
        {nome}
        <ChevronDown
          size={28}
          aria-hidden="true"
          className="shrink-0 text-text-faded transition-[color,transform] group-hover:translate-y-0.5 group-hover:text-gold-cream motion-reduce:transition-none"
        />
      </button>
      <span id={descricao} hidden>
        {t("trocarHeroi")}
      </span>
    </>
  );
}

/** A foto faz o mesmo que o nome, só para o mouse: quem usa teclado ou leitor de tela já tem o nome. */
export function FotoDaTroca({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={abrirHerois}
      tabIndex={-1}
      aria-hidden="true"
      data-troca-heroi="foto"
      className={cn("shrink-0 rounded-sm transition-[filter] hover:brightness-110 motion-reduce:transition-none", className)}
    >
      {children}
    </button>
  );
}
