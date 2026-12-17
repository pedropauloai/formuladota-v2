import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { CtaWarp, Panel, Price, plate } from "@/components/v2";
import styles from "@/components/planos/beneficios.module.css";
import { WRAP } from "./layout";

const LEAD = "max-w-2xl font-display text-lg font-medium leading-snug text-text-display md:text-[1.3rem]";

function Title({ as: Tag = "h1", className }: { as?: "h1" | "h2"; className?: string }) {
  const t = useTranslations("battlepass");
  return (
    <Tag id="bp-titulo" className={cn("text-balance font-display-condensed uppercase leading-[0.86] text-text-display", className)}>
      {t.rich("title", {
        gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span>,
      })}
    </Tag>
  );
}

/** A assinatura é um painel independente. Em telas estreitas, o atalho leva direto às abas abaixo. */
export function BattlepassHero({ panel, loja, children }: { panel: ReactNode; loja: ReactNode; children: ReactNode }) {
  const t = useTranslations("battlepass");
  const w = useTranslations("planos.workspace");
  return (
    <section aria-labelledby="bp-titulo" className={styles.workspace}>
      <header className={styles.banner}>
        <Title className={styles.title} />
        <p className={styles.lead}>{t("lead")}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          <a href="#bp-beneficios" className={cn(plate({ kind: "ghost", small: true }), "lg:hidden")}>
            {w("label")}
            <ArrowDown size={14} aria-hidden="true" />
          </a>
          {loja}
        </div>
      </header>
      <div className={styles.purchase}>
        {panel}
        <p className="font-body text-sm leading-snug text-text-muted">{t("freeQueueNote")}</p>
      </div>
      {children}
    </section>
  );
}

/** O Battlepass fora de venda até a análise das partidas ficar pronta: a partida com o PPA continua na /fila. */
export function BattlepassOffSale({ seatCents }: { seatCents: number | null }) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-titulo" data-bp-fora-de-venda className={cn(WRAP, "relative pt-8 md:pt-12")}>
      <Panel tone="gold" shadow="gold" className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 p-6 md:p-8">
        <header className="max-w-2xl space-y-3">
          <Title className="text-[3rem] md:text-[4.25rem]" />
          <p className={LEAD}>{t("offSaleText")}</p>
        </header>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {seatCents !== null && <Price cents={seatCents} unit={t("perMatch")} className="text-[2.6rem]" />}
          <Link href="/fila" data-bp-jogar-com-o-ppa className={plate({ kind: "cta", large: true })}>
            <CtaWarp />
            <Play size={18} aria-hidden="true" />
            {t("offSaleCta")}
          </Link>
        </div>
      </Panel>
    </section>
  );
}
