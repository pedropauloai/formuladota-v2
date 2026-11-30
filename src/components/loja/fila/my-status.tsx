"use client";

// A vez de quem comprou, num cartão só: na party, na fila (posição e partidas até entrar), fora da
// fila com o saldo guardado (com o botão de voltar), o saldo que acabou, e o Pix (ou o cartão) que
// ainda espera pagamento. O saldo é a soma das compras que ainda têm partida.

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Gamepad2, Hourglass, Loader2, LogIn, LogOut, PauseCircle, XCircle } from "lucide-react";
import { PixPanel } from "@/components/loja/pix-panel";
import { cn } from "@/lib/utils";
import { CtaWarp, plate } from "@/components/v2";
import { formatPrice } from "@/lib/loja/money";
import { remainingMatches, type MyPendingOrder, type MyQueueEntry } from "@/lib/loja/fila/model";
import { sairDaFila, voltarParaFila } from "@/app/party/actions";
import { desistirDoCartao } from "@/app/loja/cartao";
import { CardPaymentBox } from "@/components/loja/card-payment-box";

/** Abre o Dota pela Steam no computador; no celular o link não faz nada, por isso some lá. */
const OPEN_DOTA_URL = "steam://rungameid/570";

function CalledCard({ entry, dotaId }: { entry: MyQueueEntry; dotaId: string | null }) {
  const t = useTranslations("fila");
  return (
    <section data-fila-vez="na_party" className="space-y-3 rounded-md border-2 border-play-primary bg-play-primary/10 p-5">
      <p className="flex items-center gap-2 font-display-condensed text-[2.2rem] uppercase leading-none text-play-primary">
        <Gamepad2 size={26} aria-hidden="true" /> {t("calledTitle")}
      </p>
      <p className="text-sm text-text-body">{t("calledText")}</p>
      <p data-fila-saldo={remainingMatches(entry)} className="text-sm font-medium text-text-display">
        {t("balance", { count: remainingMatches(entry) })}
      </p>
      {dotaId && <p className="text-xs text-text-muted">{t("dotaId", { id: dotaId })}</p>}
      <a
        href={OPEN_DOTA_URL}
        className={cn(plate({ kind: "cta" }), "hidden md:inline-flex")}
      >
        <CtaWarp />
        {t("openDota")}
      </a>
    </section>
  );
}

function LeaveButton({ bookingId, onChanged }: { bookingId: string; onChanged: () => Promise<void> }) {
  const t = useTranslations("fila");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const leave = () => {
    if (!window.confirm(t("leaveConfirm"))) return;
    startTransition(async () => {
      const result = await sairDaFila(bookingId);
      if (!result.ok) {
        setError(t(`errors.${result.error}`));
        return;
      }
      await onChanged();
    });
  };
  return (
    <div className="pt-2">
      {/* Placa de metal pequena, como o "sair do grupo" do cliente: à mão, sem competir com a vez. */}
      <button type="button" data-fila-sair disabled={pending} onClick={leave} className={plate({ kind: "ghost", small: true })}>
        <LogOut size={14} aria-hidden="true" /> {t("leave")}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function WaitingCard({ entry, onAir, onChanged }: { entry: MyQueueEntry; onAir: boolean; onChanged: () => Promise<void> }) {
  const t = useTranslations("fila");
  const next = entry.matchesUntilTurn === 0 || entry.position === 1;
  return (
    <section data-fila-vez="aguardando" className="space-y-2 rounded-md border border-gold/50 bg-bg-base p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-text-display">
        <Hourglass size={16} className="text-gold" aria-hidden="true" /> {t("waitingTitle")}
      </p>
      {entry.position !== null && (
        <p data-fila-posicao={entry.position} className="font-display-condensed text-[4.6rem] leading-[0.85] text-gold [text-shadow:0_0_18px_var(--fd-raw-gold-glow)]">
          {t("waitingPosition", { position: entry.position })}
        </p>
      )}
      <p className="text-sm text-text-body">{next ? t("waitingNext") : t("waitingIn", { count: entry.matchesUntilTurn ?? 0 })}</p>
      <p data-fila-saldo={remainingMatches(entry)} className="text-sm text-text-body">
        {t("balance", { count: remainingMatches(entry) })}
      </p>
      {/* Comprou fora da live: a fila só anda quando a live começar. */}
      <p className="text-xs leading-relaxed text-text-muted">{t(onAir ? "waitingHint" : "waitingHintOffAir")}</p>
      <LeaveButton bookingId={entry.id} onChanged={onChanged} />
    </section>
  );
}

/** Fora da fila com saldo guardado: saiu ou o PPA tirou; um toque e volta para o fim da fila de agora. */
function PausedCard({ entry, onChanged }: { entry: MyQueueEntry; onChanged: () => Promise<void> }) {
  const t = useTranslations("fila");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const rejoin = () =>
    startTransition(async () => {
      setError(null);
      const result = await voltarParaFila().catch(() => ({ ok: false as const, error: "voltar" as const }));
      if (!result.ok) setError(t(`errors.${result.error}`));
      await onChanged();
    });
  return (
    <section data-fila-vez="pausado" className="space-y-3 rounded-md border border-border-strong bg-bg-base p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-text-display">
        <PauseCircle size={16} className="text-gold" aria-hidden="true" /> {t("pausedTitle")}
      </p>
      <p data-fila-saldo={remainingMatches(entry)} className="font-display-condensed text-[2.2rem] uppercase leading-none text-gold">
        {t("balance", { count: remainingMatches(entry) })}
      </p>
      <button type="button" data-fila-voltar disabled={pending} onClick={rejoin} className={plate({ kind: "cta", block: true })}>
        <CtaWarp />
        <LogIn size={16} aria-hidden="true" /> {pending ? t("rejoining") : t("rejoin")}
      </button>
      {error && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
    </section>
  );
}

function FinishedCard({ entry }: { entry: MyQueueEntry }) {
  const t = useTranslations("fila");
  const done = entry.state === "concluido";
  const Icon = done ? CheckCircle2 : XCircle;
  return (
    <section data-fila-vez={entry.state} className="flex items-start gap-3 rounded-md border border-border-strong bg-bg-base p-5">
      <Icon size={22} className={cn("shrink-0", done ? "text-play-primary" : "text-text-muted")} aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-display-condensed text-[1.7rem] uppercase leading-none text-text-display">{done ? t("doneTitle") : t("removedText")}</p>
        {done && <p className="text-sm text-text-muted">{t("doneText", { count: entry.played })}</p>}
      </div>
    </section>
  );
}

interface MyEntryCardProps {
  entry: MyQueueEntry;
  dotaId: string | null;
  /** Live no ar: quem espera deixa o Dota aberto; fora dela, espera a live começar. */
  onAir: boolean;
  onChanged: () => Promise<void>;
}

export function MyEntryCard({ entry, dotaId, onAir, onChanged }: MyEntryCardProps) {
  if (entry.state === "na_party") return <CalledCard entry={entry} dotaId={dotaId} />;
  if (entry.state === "aguardando") return <WaitingCard entry={entry} onAir={onAir} onChanged={onChanged} />;
  if (entry.state === "pausado") return <PausedCard entry={entry} onChanged={onChanged} />;
  return <FinishedCard entry={entry} />;
}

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
