// As regras da compra, uma linha cada, onde evitam prejuízo (a garantia, o 8º dia, a renovação, o Pix, a Steam e o MMR;
// a fonte é src/lib/legal/termos.ts e docs/battlepass/spec.md), e as perguntas curtas que a tela não responde.

import { useTranslations } from "next-intl";
import { ArrowRight, CalendarClock, CreditCard, Link2, Plus, QrCode, Scale, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Panel, textLink } from "@/components/v2";
import { SECTION_TITLE, WRAP } from "@/components/battlepass/layout";

const REGRAS: readonly { chave: string; icon: LucideIcon }[] = [
  { chave: "ruleGuarantee", icon: ShieldCheck },
  { chave: "ruleDay8", icon: CalendarClock },
  { chave: "ruleCard", icon: CreditCard },
  { chave: "rulePix", icon: QrCode },
  { chave: "ruleSteam", icon: Link2 },
  { chave: "ruleNoMmr", icon: Scale },
];

const PERGUNTAS = ["Gerenciar", "Ranked", "Ai", "Live", "Shards"] as const;

export function RegrasEPerguntas() {
  const t = useTranslations("battlepass");
  return (
    <section aria-label={t("rulesLabel")} className={cn(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12")}>
      <div className="space-y-5">
        <h2 id="bp-regras" className={SECTION_TITLE}>
          {t("rulesTitle")}
        </h2>
        <Panel className="px-5 py-2">
          <ul className="divide-y divide-border-subtle" aria-labelledby="bp-regras">
            {REGRAS.map(({ chave, icon: Icon }) => (
              <li key={chave} data-bp-regra={chave} className="flex items-start gap-3 py-3.5 text-sm leading-relaxed text-text-body">
                <Icon size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
                <span>{t.rich(chave, { b: (chunks) => <strong className="font-semibold text-text-display">{chunks}</strong> })}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Link href="/termos" className={textLink}>
          {t("termsLink")}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <div className="space-y-5">
        <h2 id="bp-perguntas" className={SECTION_TITLE}>
          {t("faqTitle")}
        </h2>
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          {PERGUNTAS.map((p) => (
            <details key={p} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-base font-bold text-text-display hover:text-gold md:text-lg [&::-webkit-details-marker]:hidden">
                {t(`faq${p}Q`)}
                <Plus size={18} className="shrink-0 text-gold transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="max-w-2xl pb-5 font-body text-sm leading-relaxed text-text-body md:text-base">{p === "Gerenciar" ? t("faqGerenciarA", { reembolso: t("refundCta") }) : t(`faq${p}A`)}
                {p === "Gerenciar" && <a href="#assinar" className={cn(textLink, "mt-2 block w-fit")}>{t("faqGerenciarLink")}</a>}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
