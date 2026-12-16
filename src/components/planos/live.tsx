// A análise ao vivo na live do PPA, uma por ciclo a pedido (spec: docs/battlepass/analise.md, "Análise na live"): a
// confirmação real do pedido e os três passos dele, do clique à live. O data-bp-analise-ao-vivo é contrato do teste do
// anual (scripts/battlepass/e2e-anual.mjs): um só na página.

import { useLocale, useTranslations } from "next-intl";
import { HexBadge } from "@/components/v2";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { capturaDaLive } from "./capturas";
import { Tela } from "./tela";

const PASSOS = [1, 2, 3] as const;

export function BeneficioLive() {
  const t = useTranslations("battlepass");
  const locale = useLocale();
  return (
    <section aria-labelledby="bp-live" data-bp-analise-ao-vivo className={WRAP}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="min-w-0 space-y-6 lg:order-2">
          <header className="space-y-3">
            <h2 id="bp-live" className={SECTION_TITLE}>
              {t("liveTitle")}
            </h2>
            <p className={SECTION_LEAD}>{t("liveText")}</p>
          </header>
          <ol className="relative space-y-1">
            {/* A linha que liga os passos, atrás dos hexágonos. */}
            <span aria-hidden="true" className="absolute bottom-6 left-[1.3rem] top-6 w-px bg-gradient-to-b from-gold/60 via-border-strong to-play-primary/60" />
            {PASSOS.map((n) => (
              <li key={n} className="relative flex gap-4 py-2.5">
                <HexBadge size={42}>
                  <span className="font-display-condensed text-xl leading-none text-gold-cream">{n}</span>
                </HexBadge>
                <div className="min-w-0 space-y-1 pt-1">
                  <h3 className={CARD_TITLE}>{t(`liveStep${n}Title`)}</h3>
                  <p className="font-body text-sm leading-relaxed text-text-body md:text-[0.95rem]">{t(`liveStep${n}Text`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <Tela
          className="lg:order-1"
          captura={capturaDaLive(locale)}
          alt={t("liveShotAlt")}
          legenda={t("liveShotCaption")}
          tamanhos="(min-width: 1024px) 45vw, 100vw"
        />
      </div>
    </section>
  );
}
