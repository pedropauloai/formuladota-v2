// Primeira dobra da /planos. À venda (ou para quem assina): à esquerda o nome, a frase do que ele faz e a tela real do
// Relatório FORMULADOTA; à direita o painel (a compra ou o estado de quem assina) e, embaixo dele, o atalho (o relatório
// grátis ou o caminho de quem assina). No celular a ordem é nome, painel e tela: a compra fica na primeira tela. Fora
// de venda: o nome, quando ele volta e a chamada para jogar com o PPA na /fila.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { CtaWarp, Panel, Price, plate } from "@/components/v2";
import { CAPTURAS } from "@/components/planos/capturas";
import { Tela } from "@/components/planos/tela";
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

export function BattlepassHero({ panel, aside, quickAccess }: { panel: ReactNode; aside?: ReactNode; quickAccess?: ReactNode }) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-titulo" className={cn(WRAP, "relative pt-6 md:pt-8")}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-8 min-[2600px]:grid-cols-[minmax(0,1fr)_440px]">
        <header className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
          <Title className="text-[3rem] md:text-[4.25rem]" />
          <p className={LEAD}>{t("lead")}</p>
          <p className="max-w-xl font-body text-sm leading-snug text-text-muted">{t("freeQueueNote")}</p>
          {quickAccess && <div className="max-w-sm">{quickAccess}</div>}
        </header>
        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {panel}
          {aside}
        </div>
        <Tela
          className="lg:col-start-1 lg:row-start-2"
          captura={CAPTURAS.relatorio}
          alt={t("heroShotAlt")}
          legenda={t("heroShotCaption")}
          prioridade
          tamanhos="(min-width: 1024px) 55vw, 100vw"
        />
      </div>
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
