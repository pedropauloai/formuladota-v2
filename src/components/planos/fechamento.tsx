// Para quem leu até o fim e ainda não assina: o preço dos dois planos, a conta do anual e o caminho de volta ao painel
// da primeira dobra. Os números vêm de src/lib/battlepass/config.ts pela conta pura de src/lib/planos/oferta.ts.

import { useTranslations } from "next-intl";
import { ArrowUp, ShieldCheck } from "lucide-react";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { formatPrice } from "@/lib/loja/money";
import { contaDoAnual } from "@/lib/planos/oferta";
import { cn } from "@/lib/utils";
import { CtaWarp, Embers, Panel, Price, plate } from "@/components/v2";
import { WRAP } from "@/components/battlepass/layout";

export function Fechamento() {
  const t = useTranslations("battlepass");
  const conta = contaDoAnual();
  return (
    <section aria-labelledby="bp-fechamento" className={WRAP}>
      <Panel tone="gold" shadow="gold" className="relative overflow-hidden px-6 py-10 md:px-10">
        <Embers count={6} />
        <div className="relative flex flex-col items-center gap-5 text-center">
          <h2 id="bp-fechamento" className="text-balance font-display-condensed text-[2.6rem] uppercase leading-[0.9] text-text-display md:text-[3.4rem]">
            {t.rich("title", { gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span> })}
          </h2>
          <div className="flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1">
            <Price cents={BATTLEPASS.priceCents} unit={t("perMonth")} className="text-[2.6rem]" />
            {conta && (
              <p className="font-body text-sm text-text-body md:text-base">
                {t("closingAnnual", { annualPrice: formatPrice(BATTLEPASS.annualCents), paid: conta.mesesPagos, months: conta.mesesLevados })}
              </p>
            )}
          </div>
          <a href="#assinar" className={cn(plate({ kind: "cta", large: true }), "min-w-[18rem]")}>
            <CtaWarp />
            {t("closingCta")}
            <ArrowUp size={18} aria-hidden="true" />
          </a>
          <p className="flex items-center gap-2 font-body text-xs text-text-muted">
            <ShieldCheck size={14} className="shrink-0 text-gold" aria-hidden="true" />
            {t("closingGuarantee")}
          </p>
        </div>
      </Panel>
    </section>
  );
}
