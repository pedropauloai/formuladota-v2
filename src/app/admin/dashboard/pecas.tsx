// Peças do painel do admin: o bloco de metal do design 2.0 com título e atalho, o número em ouro e a
// linha de número pequeno. Instrumento, não vitrine: Teko nos números e títulos, Ubuntu no texto.

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { panel, textLink } from "@/components/v2";
import { cn } from "@/lib/utils";

export const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = (cents: number) => BRL.format(cents / 100).replace(/\s/g, " ");
export const pct = (parte: number, todo: number) =>
  todo > 0 ? `${((parte / todo) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "-";

interface BlocoProps {
  titulo: string;
  /** Atalho do canto: para a página que detalha o bloco. */
  atalho?: { href: string; texto: string; externo?: boolean };
  className?: string;
  children: ReactNode;
  id?: string;
}

export function Bloco({ titulo, atalho, className, children, id }: BlocoProps) {
  return (
    <section className={cn(panel(), "flex min-w-0 flex-col p-5", className)} aria-label={titulo} data-painel-bloco={id}>
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-display-condensed text-[1.75rem] uppercase leading-none tracking-wide text-text-display">{titulo}</h2>
        {atalho && <Atalho {...atalho} />}
      </header>
      <div className="mt-4 flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

export function Atalho({ href, texto, externo }: { href: string; texto: string; externo?: boolean }) {
  const classe = cn(textLink, "shrink-0 hover:text-text-display");
  const seta = <ChevronRight size={14} aria-hidden="true" />;
  if (externo) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classe}>
        {texto} {seta}
      </a>
    );
  }
  return (
    <Link href={href} className={classe}>
      {texto} {seta}
    </Link>
  );
}

/** Número do bloco: o valor em Teko, o rótulo embaixo. "ouro" é dinheiro; "claro" é contagem. */
export function Numero({ valor, rotulo, tom = "claro", grande }: { valor: string; rotulo: string; tom?: "ouro" | "claro"; grande?: boolean }) {
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "font-display-condensed leading-none",
          grande ? "text-[2.75rem]" : "text-[2.25rem]",
          tom === "ouro" ? "text-gold" : "text-text-display",
        )}
      >
        {valor}
      </p>
      <p className="mt-1.5 text-sm text-text-muted">{rotulo}</p>
    </div>
  );
}

/** Linha de leitura com o número à direita, alinhado em coluna. */
export function Linha({ rotulo, valor, apagada }: { rotulo: ReactNode; valor: ReactNode; apagada?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2 text-[15px]", apagada ? "text-text-faded" : "text-text-body")}>
      <span className="min-w-0 truncate">{rotulo}</span>
      <span className="shrink-0 tabular-nums">{valor}</span>
    </div>
  );
}
