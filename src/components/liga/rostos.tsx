"use client";

// As fotos da lista de quem quer jogar, sempre quadradas (rounded-sm, o padrão do cliente do Dota). Três tamanhos:
// a fileira do card da coluna direita (o nick fica na dica do mouse e no leitor de tela), a grade da primeira dobra
// e a grade inteira da seção da lista, com o nick embaixo de cada foto.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import type { QuemQuerJogar } from "@/lib/enquete/liga";

type Tamanho = "fileira" | "grade" | "inteira";

const AVATAR: Record<Tamanho, "xs" | "md" | "lg"> = { fileira: "xs", grade: "md", inteira: "lg" };

function Pessoa({ pessoa, tamanho }: { pessoa: QuemQuerJogar; tamanho: Tamanho }) {
  const avatar = (
    <UserAvatar
      src={pessoa.foto ?? undefined}
      alt=""
      fallback={pessoa.nick.slice(0, 2)}
      size={AVATAR[tamanho]}
    />
  );
  if (tamanho === "fileira") {
    return (
      <li title={pessoa.nick} className="shrink-0">
        {avatar}
        <span className="sr-only">{pessoa.nick}</span>
      </li>
    );
  }
  return (
    <li className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      {avatar}
      <span
        className={cn(
          "block w-full truncate font-body text-text-body",
          tamanho === "inteira" ? "text-sm" : "text-xs"
        )}
      >
        {pessoa.nick}
      </span>
    </li>
  );
}

/** As fotos de quem já disse Sim. "max" corta a lista e mostra quantos ficaram de fora. */
export function Rostos({
  lista,
  tamanho,
  max,
  className,
}: {
  lista: QuemQuerJogar[];
  tamanho: Tamanho;
  max?: number;
  className?: string;
}) {
  const t = useTranslations("shell.enqueteLiga");
  const mostrar = max !== undefined ? lista.slice(0, max) : lista;
  const fora = lista.length - mostrar.length;
  return (
    <ul
      data-liga-lista={tamanho}
      data-liga-lista-total={lista.length}
      aria-label={t("listaTitulo")}
      className={cn(
        tamanho === "fileira" && "flex flex-wrap items-center gap-1",
        tamanho === "grade" && "grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-x-2 gap-y-3",
        tamanho === "inteira" && "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-x-3 gap-y-5",
        className
      )}
    >
      {mostrar.map((pessoa, i) => (
        <Pessoa key={`${pessoa.nick}-${i}`} pessoa={pessoa} tamanho={tamanho} />
      ))}
      {fora > 0 && (
        <li
          className={cn(
            "flex shrink-0 items-center justify-center rounded-sm border border-border-subtle bg-bg-elevated font-display text-text-muted tabular-nums",
            tamanho === "fileira" ? "size-6 text-[0.65rem]" : "size-10 self-start justify-self-center text-sm"
          )}
        >
          {t("listaMais", { count: fora })}
        </li>
      )}
    </ul>
  );
}
