"use client";

// A compra do Battlepass no painel: a escolha do plano (mensal ou anual), o preço em ouro, "Assinar no cartão" (renova
// todo mês ou a cada 12 meses) e o Pix do período (não renova), e a garantia. Visitante vai entrar com o Discord e volta
// para cá com o plano escolhido; quem está logado compra direto.

import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { annualFreeMonths, monthlyEquivalentCents, type Plano } from "@/lib/battlepass/plano";
import { formatPrice } from "@/lib/loja/money";
import { localizePath } from "@/i18n/pathnames";
import { cn } from "@/lib/utils";
import { CtaWarp, Price, plate } from "@/components/v2";
import type { BattlepassActions } from "./use-battlepass-actions";
import { PlanSwitch } from "./plan-switch";

const PRICE_SIZE = "text-[4.2rem] md:text-[4.6rem]";

export function PriceBlock({ plano }: { plano: Plano }) {
  const t = useTranslations("battlepass");
  if (plano === "anual") {
    const free = annualFreeMonths();
    return (
      <div className="space-y-2" data-bp-preco={BATTLEPASS.annualCents}>
        <Price cents={BATTLEPASS.annualCents} unit={t("perYear")} className={PRICE_SIZE} />
        <p className="text-sm text-text-body">
          {t("annualMonthly", { price: formatPrice(monthlyEquivalentCents(BATTLEPASS.annualCents)) })}
          {free > 0 && <strong className="font-semibold text-gold"> · {t("freeMonths", { count: free })}</strong>}
        </p>
        <p className="text-xs text-text-muted">{t("payWith")}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2" data-bp-preco={BATTLEPASS.priceCents}>
      <Price cents={BATTLEPASS.priceCents} unit={t("perMonth")} className={PRICE_SIZE} />
      <p className="text-xs text-text-muted">{t("payWith")}</p>
    </div>
  );
}

/** Visitante: o mesmo botão leva ao login com o Discord e volta para a /planos no plano escolhido. */
function useLoginHref(plano: Plano): string {
  const locale = useLocale();
  const back = `${localizePath("/planos", locale)}${plano === "anual" ? "?plano=anual" : ""}`;
  return `/login?next=${encodeURIComponent(back)}`;
}

export function CardButton({ actions, plano, large = true }: { actions: BattlepassActions | null; plano: Plano; large?: boolean }) {
  const t = useTranslations("battlepass");
  const login = useLoginHref(plano);
  const busy = actions?.busy ?? null;
  const className = plate({ kind: "cta", large, block: true });
  const content = (
    <>
      <CtaWarp />
      {busy === "cartao" ? t("opening") : t("cardCta")}
      <ArrowRight size={18} aria-hidden="true" />
    </>
  );
  if (!actions) {
    return (
      <a href={login} data-bp-assinar-cartao={plano} className={className}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" data-bp-assinar-cartao={plano} disabled={busy !== null} onClick={() => actions.startCard(plano)} className={className}>
      {content}
    </button>
  );
}

export function PixButton({ actions, plano, label }: { actions: BattlepassActions | null; plano: Plano; label?: string }) {
  const t = useTranslations("battlepass");
  const login = useLoginHref(plano);
  const busy = actions?.busy ?? null;
  const className = cn(plate({ kind: "ghost", block: true }), "min-h-[3.25rem]");
  const text = busy === "pix" ? t("generating") : (label ?? t(plano === "anual" ? "pixCtaAnnual" : "pixCta"));
  if (!actions) {
    return (
      <a href={login} data-bp-pagar-pix={plano} className={className}>
        {text}
      </a>
    );
  }
  return (
    <button type="button" data-bp-pagar-pix={plano} disabled={busy !== null} onClick={() => actions.startPix(plano)} className={className}>
      {text}
    </button>
  );
}

export function ActionError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-sm border border-error/40 bg-error/10 p-2.5 text-sm text-text-body">
      {error}
    </p>
  );
}

export function GuaranteeLine() {
  const t = useTranslations("battlepass");
  return (
    <p className="flex items-start gap-3 border-t border-border-subtle pt-4 text-sm leading-snug text-text-body">
      <ShieldCheck size={20} className="mt-px shrink-0 text-gold" aria-hidden="true" />
      <span>{t.rich("guaranteeLine", { b: (chunks) => <strong className="font-bold text-text-display">{chunks}</strong> })}</span>
    </p>
  );
}

/** As duas formas de pagar o plano escolhido, com o que cada uma faz, e o aviso do login para o visitante. */
export function BuyButtons({ actions, plano }: { actions: BattlepassActions | null; plano: Plano }) {
  const t = useTranslations("battlepass");
  const annual = plano === "anual";
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <CardButton actions={actions} plano={plano} />
        <p className="text-center text-xs text-text-muted" data-bp-renovacao={plano}>
          {t(annual ? "cardNoteAnnual" : "cardNote")}
        </p>
      </div>
      <div className="space-y-2">
        <PixButton actions={actions} plano={plano} />
        <p className="text-center text-xs text-text-muted">{t(annual ? "pixNoteAnnual" : "pixNote")}</p>
      </div>
      {!actions && <p className="text-center text-xs text-text-faded">{t("loginNote")}</p>}
      <ActionError error={actions?.error ?? null} />
    </div>
  );
}

/** A escolha do plano, o preço e as formas de pagar: a compra de quem não assina e de quem volta depois de acabar. */
export function PlanPurchase({ actions, plano, onPlano }: { actions: BattlepassActions | null; plano: Plano; onPlano: (plano: Plano) => void }) {
  return (
    <>
      <PlanSwitch plano={plano} onChange={onPlano} />
      <PriceBlock plano={plano} />
      <BuyButtons actions={actions} plano={plano} />
    </>
  );
}

/** O que vem no Battlepass, logo abaixo das formas de pagar. */
function IncludedList() {
  const t = useTranslations("battlepass");
  const items = [t("roomsTitleOn"), t("badgeTitle")];
  return (
    <ul className="space-y-2 border-t border-border-subtle pt-4">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm text-text-body">
          <Check size={16} className="mt-0.5 shrink-0 text-play-primary" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

interface OfferProps {
  actions: BattlepassActions | null;
  guarantee: boolean;
  plano: Plano;
  onPlano: (plano: Plano) => void;
}

/** Quem ainda não tem o Battlepass: plano, preço, as duas formas de pagar e a garantia (só para quem nunca pagou). */
export function Offer({ actions, guarantee, plano, onPlano }: OfferProps) {
  return (
    <>
      <PlanPurchase actions={actions} plano={plano} onPlano={onPlano} />
      <IncludedList />
      {guarantee && (
        <div className="mt-auto">
          <GuaranteeLine />
        </div>
      )}
    </>
  );
}
