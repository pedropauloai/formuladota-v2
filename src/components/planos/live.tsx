// O pedido é feito a partir da própria partida, não de uma captura do histórico do PPA.
import { useTranslations } from "next-intl";
import { HexBadge } from "@/components/v2";
import { BP_HEX, CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";

const PASSOS = [1, 2, 3] as const;

export function BeneficioLive() {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-live" data-bp-analise-ao-vivo className={WRAP}>
      <div className="space-y-5">
        <header className="space-y-3">
          <h2 id="bp-live" className={SECTION_TITLE}>
            {t("liveTitle")}
          </h2>
          <p className={SECTION_LEAD}>{t("liveText")}</p>
        </header>
        <ol className="relative space-y-1 before:absolute before:bottom-6 before:left-[1.3rem] before:top-6 before:w-px before:bg-gradient-to-b before:from-gold/60 before:via-border-strong before:to-play-primary/60">
          {PASSOS.map((n) => (
            <li key={n} className="relative flex gap-4 py-2.5">
              <HexBadge size={42} className={BP_HEX}>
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
    </section>
  );
}
