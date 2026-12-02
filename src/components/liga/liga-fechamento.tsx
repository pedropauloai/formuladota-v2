// O fim da /liga: a lista inteira de quem quer jogar (quando passa da primeira dobra), as perguntas de quem chega
// (abertas no clique, sem script) e a chamada final com quantos Sim faltam.

import { getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { META_LIGA } from "@/lib/enquete/liga";
import { SecaoQuemQuerJogar } from "./liga-lista";
import { LigaFim } from "./liga-fim";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "./layout";

const PERGUNTAS = [1, 2, 3, 4, 5, 6] as const;

export async function LigaQuemQuerJogar() {
  const t = await getTranslations("liga");
  return (
    <SecaoQuemQuerJogar
      titulo={t("listaSecaoTitulo")}
      lead={t("listaSecaoLead")}
      classeTitulo={SECTION_TITLE}
      classeLead={SECTION_LEAD}
      wrap={WRAP}
    />
  );
}

export async function LigaPerguntas() {
  const t = await getTranslations("liga");
  return (
    <section aria-labelledby="liga-perguntas" className={cn(WRAP, "space-y-5")}>
      <h2 id="liga-perguntas" className={SECTION_TITLE}>{t("faqTitulo")}</h2>
      <div className="grid gap-2 md:grid-cols-2">
        {PERGUNTAS.map((n) => (
          <details key={n} className={cn(panel("neutral"), "group p-0")}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-display text-base font-semibold text-text-display [&::-webkit-details-marker]:hidden">
              {t(`faq${n}P`)}
              <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="px-4 pb-4 font-body text-sm leading-relaxed text-text-body">{t(`faq${n}R`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export async function LigaChamadaFinal() {
  const t = await getTranslations("liga");
  const falta: Record<number, string> = {};
  for (let n = 1; n <= META_LIGA; n += 1) falta[n] = t("fimTitulo", { falta: n });
  return (
    <section className={cn(WRAP, "pb-4")}>
      <div className={cn(panel("shine"), "px-5 py-10 md:py-14")}>
        <LigaFim titulos={{ falta, meta: t("fimTituloMeta") }} texto={t("fimTexto")} />
      </div>
    </section>
  );
}
