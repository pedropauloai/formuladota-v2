"use client";

// A lista de quem quer jogar na /liga: a grade curta da primeira dobra (até 12 fotos e o link para o resto) e, quando
// passa de 12, a seção com a lista inteira mais abaixo. As duas leem o mesmo estado do voto: votou Sim logado, o nick
// aparece nas duas.

import { useTranslations } from "next-intl";
import { ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { panel, textLink } from "@/components/v2";
import { useEnqueteDaPagina } from "./enquete-liga-provider";
import { Rostos } from "./rostos";

/** Quantas fotos a primeira dobra mostra; acima disso, a seção da lista inteira aparece. */
export const NA_DOBRA = 12;

export function ListaCurta() {
  const t = useTranslations("shell.enqueteLiga");
  const enquete = useEnqueteDaPagina();
  if (!enquete) return null;
  const { lista } = enquete;
  return (
    <div className="space-y-3" data-liga-lista-curta>
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-display-condensed text-xl uppercase leading-none text-text-display">{t("listaTitulo")}</span>
        <span className="font-display-condensed text-lg uppercase leading-none tabular-nums text-gold">
          {t("listaContagem", { count: lista.length })}
        </span>
      </p>
      {lista.length === 0 ? (
        <p className="font-body text-sm text-text-muted">{t("listaVazia")}</p>
      ) : (
        <Rostos lista={lista} tamanho="grade" max={NA_DOBRA} />
      )}
      {lista.length > NA_DOBRA && (
        <a href="#quem-quer-jogar" className={textLink}>
          {t("listaTitulo")}
          <ArrowDown size={14} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

export function SecaoQuemQuerJogar({ titulo, lead, classeTitulo, classeLead, wrap }: {
  titulo: string;
  lead: string;
  classeTitulo: string;
  classeLead: string;
  wrap: string;
}) {
  const t = useTranslations("shell.enqueteLiga");
  const enquete = useEnqueteDaPagina();
  if (!enquete || enquete.lista.length <= NA_DOBRA) return null;
  const { lista } = enquete;
  return (
    <section id="quem-quer-jogar" aria-labelledby="liga-lista" className={cn(wrap, "scroll-mt-24 space-y-5")} data-liga-lista-completa>
      <header className="space-y-3">
        <h2 id="liga-lista" className={classeTitulo}>{titulo}</h2>
        <p className={classeLead}>{lead}</p>
      </header>
      <div className={cn(panel("gold"), "space-y-4 p-5")}>
        <p className="font-display-condensed text-2xl uppercase leading-none tabular-nums text-gold">
          {t("listaContagem", { count: lista.length })}
        </p>
        <Rostos lista={lista} tamanho="inteira" />
      </div>
    </section>
  );
}
