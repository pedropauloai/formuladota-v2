// A conduta, pelo princípio (decisões do PPA de 02/12/2026): quitar, ficar AFK ou destruir item dá punição; a
// denúncia cobre comportamento e comunicação; queda de luz e de internet tem tolerância; e a punição sobe em
// degraus. Sem número de punição: os prazos e as contas estão sendo construídos na frente da conduta.

import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Flag, PlugZap, UserX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, textLink } from "@/components/v2";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "./layout";
import styles from "./liga.module.css";

const DEGRAUS = [
  { chave: "condDegrau1", altura: "28%", cor: "var(--color-gold)", brilho: "var(--fd-raw-gold-glow)" },
  { chave: "condDegrau2", altura: "52%", cor: "var(--color-warning)", brilho: "color-mix(in oklab, var(--color-warning) 45%, transparent)" },
  { chave: "condDegrau3", altura: "76%", cor: "var(--color-brand-primary)", brilho: "var(--color-brand-primary-glow)" },
  { chave: "condDegrau4", altura: "100%", cor: "var(--color-brand-primary-deep)", brilho: "var(--color-brand-primary-glow)" },
] as const;

function Cartao({ icone: Icone, titulo, texto, cor }: { icone: typeof Flag; titulo: string; texto: string; cor: string }) {
  return (
    <li className={cn(panel("neutral"), "space-y-2 p-4")}>
      <Icone size={22} className={cor} aria-hidden="true" />
      <h3 className={CARD_TITLE}>{titulo}</h3>
      <p className="font-body text-sm leading-relaxed text-text-body">{texto}</p>
    </li>
  );
}

async function Degraus() {
  const t = await getTranslations("liga");
  return (
    <div className={cn(panel("live"), "flex flex-col gap-3 p-4")}>
      <h3 className={CARD_TITLE}>{t("condDegrausTitulo")}</h3>
      <p className="font-body text-sm text-text-body">{t("condDegrausTexto")}</p>
      <ol className="mt-auto grid h-36 grid-cols-4 items-end gap-2">
        {DEGRAUS.map((d, i) => (
          <li key={d.chave} className="flex h-full flex-col justify-end gap-1.5">
            <span
              aria-hidden="true"
              className={cn(styles.degrau, "block rounded-t-sm")}
              style={{ height: d.altura, background: d.cor, "--n": i, "--brilho": d.brilho } as CSSProperties}
            />
            <span className="text-center font-display-condensed text-sm uppercase leading-none text-text-display">{t(d.chave)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export async function LigaConduta() {
  const t = await getTranslations("liga");
  return (
    <section aria-labelledby="liga-conduta" className={cn(WRAP, "space-y-6")}>
      <header className="space-y-3">
        <h2 id="liga-conduta" className={SECTION_TITLE}>{t("condTitulo")}</h2>
        <p className={SECTION_LEAD}>{t("condLead")}</p>
      </header>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <ul className="grid gap-3 sm:grid-cols-3">
          <Cartao icone={UserX} titulo={t("condQuitTitulo")} texto={t("condQuitTexto")} cor="text-brand-primary" />
          <Cartao icone={Flag} titulo={t("condToxTitulo")} texto={t("condToxTexto")} cor="text-warning" />
          <Cartao icone={PlugZap} titulo={t("condQuedaTitulo")} texto={t("condQuedaTexto")} cor="text-play-primary" />
        </ul>
        <Degraus />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="font-body text-sm text-text-body">{t("condIdentidade")}</p>
        <Link href="/codigo-de-conduta" className={textLink}>
          {t("condLink")}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
