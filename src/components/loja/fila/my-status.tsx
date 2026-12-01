"use client";

// O pagamento que ainda espera na /fila: o Pix com o QR e o código, ou o formulário do cartão do Mercado Pago
// na própria página, com a saída para o Pix. A vez e o saldo de quem comprou ficam em my-balance.tsx.

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { PixPanel } from "@/components/loja/pix-panel";
import { formatPrice } from "@/lib/loja/money";
import type { MyPendingOrder } from "@/lib/loja/fila/model";
import { desistirDoCartao } from "@/app/loja/cartao";
import { CardPaymentBox } from "@/components/loja/card-payment-box";

/** Cartão pendente: o formulário do Mercado Pago na própria fila, e a saída para o Pix. */
function CardPending({ pending, publicKey, onChanged }: { pending: MyPendingOrder; publicKey: string; onChanged: () => Promise<void> }) {
  const t = useTranslations("fila");
  const tc = useTranslations("loja.cardForm");
  const [switching, startSwitch] = useTransition();
  const [switchError, setSwitchError] = useState<string | null>(null);
  const usePix = () =>
    startSwitch(async () => {
      setSwitchError(null);
      const result = await desistirDoCartao(pending.id).catch(() => ({ ok: false }));
      if (!result.ok) setSwitchError(tc("usePixError"));
      await onChanged();
    });
  return (
    <section data-fila-cartao className="space-y-3">
      <p className="font-display-condensed text-[2rem] uppercase leading-none text-text-display">{t("cardTitle", { price: formatPrice(pending.amountCents) })}</p>
      <CardPaymentBox orderId={pending.id} amountCents={pending.amountCents} email={pending.email} publicKey={publicKey} onSettled={onChanged} />
      <button type="button" disabled={switching} onClick={usePix} className="w-full text-center text-sm text-text-muted underline-offset-2 hover:text-text-display hover:underline">
        {tc("usePix")}
      </button>
      {switchError && <p className="text-xs text-text-muted">{switchError}</p>}
    </section>
  );
}

export function PendingPayment({ pending, publicKey, onChanged }: { pending: MyPendingOrder; publicKey: string | null; onChanged: () => Promise<void> }) {
  const t = useTranslations("fila");
  if (pending.method === "cartao" && publicKey) return <CardPending pending={pending} publicKey={publicKey} onChanged={onChanged} />;
  if (pending.method === "cartao" || !pending.pix) {
    return (
      <section className="flex items-start gap-3 rounded-md border border-border-strong bg-bg-base p-5">
        <Loader2 size={20} className="shrink-0 animate-spin text-gold" aria-hidden="true" />
        <p className="text-sm text-text-body">{t("cardPending")}</p>
      </section>
    );
  }
  return (
    <section data-fila-pix className="space-y-3">
      <p className="font-display-condensed text-[2rem] uppercase leading-none text-text-display">{t("pixTitle", { price: formatPrice(pending.amountCents) })}</p>
      <PixPanel copiaECola={pending.pix.copiaECola} qrDataUrl={pending.pix.qrDataUrl} expiresAt={pending.pix.expiresAt} qrDesktopOnly />
    </section>
  );
}
