"use client";

// A compra do Battlepass no painel: a escolha do plano (mensal ou anual, com a conta do anual desenhada), o preço em
// ouro, "Assinar no cartão" (renova todo mês ou a cada 12 meses) e o Pix do período (não renova), o que vem e a
// garantia. Visitante vai entrar com o Discord e volta para cá com o plano escolhido; quem está logado compra direto.

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, BadgeCheck, FileChartColumn, MonitorPlay, ShieldCheck } from "lucide-react";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { monthlyEquivalentCents, type Plano } from "@/lib/battlepass/plano";
import { formatPrice } from "@/lib/loja/money";
import { formatarNumero } from "@/lib/progresso/extrato";
import { contaDoAnual, type ContaDoAnual } from "@/lib/planos/oferta";
import { localizePath } from "@/i18n/pathnames";
import { cn } from "@/lib/utils";
import { CtaWarp, Price, plate } from "@/components/v2";
import type { BattlepassActions } from "./use-battlepass-actions";
import { ShardIcon } from "@/components/shards/shard-icon";
import { PlanSwitch } from "./plan-switch";

const PRICE_SIZE = "text-[4.2rem] md:text-[4.6rem]";

/** "Paga 10, leva 12" desenhado: um quadrinho por mês do ano, os grátis em ouro. */
function MesesDoAno({ conta }: { conta: ContaDoAnual }) {
  return (
    <ol aria-hidden="true" className="grid grid-cols-12 gap-1">
      {Array.from({ length: conta.mesesLevados }, (_, i) => (
        <li
          key={i}
          className={cn("h-2.5 rounded-[1px]", i < conta.mesesPagos ? "bg-text-faded/45" : "bg-gold shadow-[0_0_10px_var(--fd-raw-gold-glow)]")}
        />
      ))}
    </ol>
  );
}

export function PriceBlock({ plano }: { plano: Plano }) {
  const t = useTranslations("battlepass");
  if (plano === "anual") {
    const conta = contaDoAnual();
    return (
      <div className="space-y-3" data-bp-preco={BATTLEPASS.annualCents}>
        <Price cents={BATTLEPASS.annualCents} unit={t("perYear")} className={PRICE_SIZE} />
        {conta && (
          <div className="space-y-2">
            <MesesDoAno conta={conta} />
            <p className="text-sm font-medium text-text-display">
              {t("annualMath", { paid: conta.mesesPagos, months: conta.mesesLevados })}{" "}
              <strong className="font-semibold text-gold">{t("freeMonths", { count: conta.mesesGratis })}</strong>
            </p>
            <p className="text-xs leading-relaxed text-text-muted">
              {t("annualSaving", {
                price: formatPrice(monthlyEquivalentCents(BATTLEPASS.annualCents)),
                saving: formatPrice(conta.economiaCents),
              })}
            </p>
          </div>
        )}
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

export function CardButton({ actions, plano, large = true, loginHintId }: { actions: BattlepassActions | null; plano: Plano; large?: boolean; loginHintId?: string }) {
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
      <a href={login} aria-describedby={loginHintId} data-bp-assinar-cartao={plano} className={className}>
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

export function PixButton({ actions, plano, label, loginHintId }: { actions: BattlepassActions | null; plano: Plano; label?: string; loginHintId?: string }) {
  const t = useTranslations("battlepass");
  const login = useLoginHref(plano);
  const busy = actions?.busy ?? null;
  const className = cn(plate({ kind: "ghost", block: true }), "min-h-[3.25rem]");
  const text = busy === "pix" ? t("generating") : (label ?? t(plano === "anual" ? "pixCtaAnnual" : "pixCta"));
  if (!actions) {
    return (
      <a href={login} aria-describedby={loginHintId} data-bp-pagar-pix={plano} className={className}>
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

/** A garantia de toda assinatura nova (src/lib/battlepass/contract.ts): quem vê a compra não tem o Battlepass valendo. */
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
  const loginHintId = useId();
  const annual = plano === "anual";
  return (
    <div className="space-y-4">
      {!actions && <p id={loginHintId} className="text-center text-xs text-text-body">{t("loginNote")}</p>}
      <div className="space-y-2">
        <CardButton actions={actions} plano={plano} loginHintId={loginHintId} />
        <p className="text-center text-xs text-text-muted" data-bp-renovacao={plano}>
          {t(annual ? "cardNoteAnnual" : "cardNote")}
        </p>
      </div>
      <div className="space-y-2">
        <PixButton actions={actions} plano={plano} loginHintId={loginHintId} />
        <p className="text-center text-xs text-text-muted">{t(annual ? "pixNoteAnnual" : "pixNote")}</p>
      </div>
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

/** O que vem no Battlepass, logo abaixo das formas de pagar: os quatro benefícios, cada um com o ícone da seção dele. */
function IncludedList() {
  const t = useTranslations("battlepass");
  const items = [
    { icon: FileChartColumn, text: t("includesReport") },
    { icon: MonitorPlay, text: t("includesLive") },
    { icon: ShardIcon, text: t("includesShards", { shards: formatarNumero(BATTLEPASS.bonusShards) }) },
    { icon: BadgeCheck, text: t("includesBadge") },
  ];
  return (
    <ul className="space-y-2.5 border-t border-border-subtle pt-4" aria-label={t("includesTitle")}>
      {items.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-start gap-2.5 text-sm leading-snug text-text-body">
          <Icon size={17} className="mt-px shrink-0 text-gold" aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  );
}

interface OfferProps {
  actions: BattlepassActions | null;
  plano: Plano;
  onPlano: (plano: Plano) => void;
}

/**
 * Quem não tem o Battlepass valendo: plano, preço, as duas formas de pagar, o que vem e a garantia. Todo pagamento
 * feito daqui começa uma assinatura nova, e a garantia vale para cada uma (src/lib/battlepass/contract.ts).
 */
export function Offer({ actions, plano, onPlano }: OfferProps) {
  return (
    <>
      <PlanPurchase actions={actions} plano={plano} onPlano={onPlano} />
      <IncludedList />
      <div className="mt-auto">
        <GuaranteeLine />
      </div>
    </>
  );
}
