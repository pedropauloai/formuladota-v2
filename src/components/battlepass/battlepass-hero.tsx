// Primeira dobra da /planos. À venda (salas do site no ar): o nome, a frase do que ele dá e, lado a
// lado, o que vem no Battlepass e o painel; no celular o painel vem antes, para a chamada ficar na
// primeira tela. Fora de venda (salas pausadas e sem assinatura): o nome, quando ele volta, a chamada
// para jogar com o PPA na /party e a enquete das salas.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { CtaWarp, Price, plate } from "@/components/v2";
import { PollProgress } from "./battlepass-includes";
import { WRAP } from "./layout";

const LEAD = "max-w-2xl font-display text-lg font-medium leading-snug text-text-display md:text-[1.375rem]";

/** Com a loja de Shards no alto da página, o Battlepass vira seção (h2). */
export type TitleTag = "h1" | "h2";

function Title({ as: Tag = "h1" }: { as?: TitleTag }) {
  const t = useTranslations("battlepass");
  return (
    <Tag id="bp-titulo" className="font-display-condensed text-[3.4rem] uppercase leading-[0.85] text-text-display md:text-[4.8rem]">
      {t.rich("title", {
        gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span>,
      })}
    </Tag>
  );
}

export function BattlepassHero({ panel, includes, titleAs }: { panel: ReactNode; includes: ReactNode; titleAs?: TitleTag }) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-titulo" className={cn(WRAP, "relative pt-6 md:pt-8")}>
      <header className="mb-5 max-w-3xl space-y-3 md:mb-7">
        <Title as={titleAs} />
        <p className={LEAD}>{t("lead")}</p>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px] 2xl:gap-5 min-[2600px]:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">{panel}</div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">{includes}</div>
      </div>
    </section>
  );
}

interface OffSaleProps {
  /** Preço de uma partida com o PPA, do catálogo da loja; null quando o catálogo não responde. */
  seatCents: number | null;
  /** "Sim" na enquete da liga, com a flag dela ligada; null sem enquete. */
  pollYes: number | null;
  titleAs?: TitleTag;
}

/** O Battlepass fora de venda enquanto as salas do site estão pausadas. */
export function BattlepassOffSale({ seatCents, pollYes, titleAs }: OffSaleProps) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-titulo" data-bp-fora-de-venda className={cn(WRAP, "relative pt-10 md:pt-16")}>
      <div className="max-w-3xl space-y-7">
        <header className="space-y-3">
          <Title as={titleAs} />
          <p className={LEAD}>{t("offSaleText")}</p>
        </header>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/fila" data-bp-jogar-com-o-ppa className={plate({ kind: "cta", large: true })}>
            <CtaWarp />
            <Play size={18} aria-hidden="true" />
            {t("offSaleCta")}
          </Link>
          {seatCents !== null && <Price cents={seatCents} unit={t("perMatch")} className="text-[2.6rem]" />}
        </div>
        <PollProgress yes={pollYes} className="max-w-md" />
      </div>
    </section>
  );
}
