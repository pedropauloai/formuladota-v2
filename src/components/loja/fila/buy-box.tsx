"use client";

// Compra de partidas na fila: o preço por partida e o de 10 no topo, a vez de quem já comprou, o Pix
// pendente e o botão. Quem está logado com a Steam vinculada compra em dois toques: "Comprar" e
// "Copiar código Pix". Sem login ou sem Steam, o botão leva a resolver isso e voltar. Comprar mais
// soma no saldo, que não expira (migration 203).

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, LogIn, Minus, Plus } from "lucide-react";
import { useSound } from "@/lib/sound/hooks";
import { formatPrice } from "@/lib/loja/money";
import { unitCentsFor, type VolumePrice } from "@/lib/loja/pricing";
import { garantirVaga } from "@/app/party/actions";
import type { PublicLive, QueueView } from "@/lib/loja/fila/model";
import { CtaWarp, Panel, Price, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { MyEntryCard, PendingPayment } from "./my-status";
import { MyStatement } from "./my-statement";

export interface FilaViewer {
  loggedIn: boolean;
  hasSteam: boolean;
  /** ID de amigo do Dota de quem está logado (pela Steam vinculada). */
  dotaId: string | null;
  /** Chave pública do Mercado Pago: abre o formulário de cartão dentro da página. */
  mpPublicKey: string | null;
}

export interface FilaOffer {
  priceCents: number;
  /** A partir de quantas partidas cada uma sai mais barato (10 por R$ 120); null = sem desconto. */
  volume: VolumePrice | null;
  maxQuantity: number;
  onSale: boolean;
}

/** Preço por partida e, ao lado, o pacote: um toque nele já escolhe as 10. */
function PriceLine({ offer, onPack }: { offer: FilaOffer; onPack: ((count: number) => void) | null }) {
  const t = useTranslations("fila");
  const pack = offer.volume;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <Price cents={offer.priceCents} unit={t("perMatch")} className="text-[2.8rem]" />
      {pack && (
        <button
          type="button"
          data-fila-pacote={pack.minQuantity}
          disabled={!onPack}
          onClick={() => onPack?.(pack.minQuantity)}
          className="rounded-sm border border-gold/60 bg-gold/10 px-3 py-1.5 text-sm font-medium text-gold transition-colors enabled:hover:bg-gold/20 disabled:cursor-default"
        >
          {t("volumeDeal", { count: pack.minQuantity, price: formatPrice(pack.minQuantity * pack.unitCents) })}
        </button>
      )}
    </div>
  );
}

function Gate({ href, label, text }: { href: string; label: string; text?: string }) {
  return (
    <div className="space-y-3">
      <a href={href} className={plate({ kind: "brand", block: true })}>
        <CtaWarp />
        <LogIn size={18} aria-hidden="true" /> {label}
      </a>
      {text && <p className="text-xs leading-relaxed text-text-muted">{text}</p>}
    </div>
  );
}

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const t = useTranslations("fila");
  const button = cn(plate({ kind: "ghost" }), "size-11 px-0");
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-text-body">{t("matchesLabel")}</span>
      <div className="flex items-center gap-2">
        <button type="button" className={button} aria-label={t("fewer")} disabled={value <= 1} onClick={() => onChange(value - 1)}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <output aria-live="polite" className="w-8 text-center font-display-condensed text-[2.2rem] leading-none text-text-display">{value}</output>
        <button type="button" className={button} aria-label={t("more")} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Compra em andamento e erro da última tentativa, guardados na caixa e não no formulário. */
interface PurchaseState {
  buying: boolean;
  setBuying: (buying: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
}

interface BuyFormProps {
  offer: FilaOffer;
  quantity: number;
  setQuantity: (n: number) => void;
  onBought: () => Promise<void>;
  state: PurchaseState;
}

function BuyForm({ offer, quantity, setQuantity, onBought, state }: BuyFormProps) {
  const t = useTranslations("fila");
  const play = useSound();
  const [, startTransition] = useTransition();
  const max = Math.max(1, offer.maxQuantity);
  const count = Math.max(1, Math.min(quantity, max));
  // A mesma conta que o servidor cobra (priceOrder): a partir de 10, cada partida sai pelo preço do pacote.
  const total = unitCentsFor(count, offer.priceCents, offer.volume) * count;
  const pending = state.buying;

  const buy = (method: "pix" | "cartao") => {
    state.setBuying(true);
    state.setError(null);
    startTransition(async () => {
      const result = await garantirVaga(count, method).catch(() => ({ ok: false as const, error: "pagamento" as const }));
      if (!result.ok) {
        play("error");
        state.setError(t(`errors.${result.error}`));
        state.setBuying(false);
        await onBought();
        return;
      }
      // Cartão: o pedido fica pendente e o formulário do Mercado Pago abre aqui mesmo, no lugar do Pix.
      play("confirm");
      await onBought();
      state.setBuying(false);
    });
  };

  return (
    <div id="fila-comprar" className="space-y-3">
      {max > 1 && <Stepper value={count} max={max} onChange={setQuantity} />}
      <button type="button" data-fila-comprar="pix" data-fila-total={total} disabled={pending} onClick={() => buy("pix")} className={plate({ kind: "cta", large: true, block: true })}>
        <CtaWarp />
        {pending ? t("buying") : t("buy", { count, price: formatPrice(total) })}
      </button>
      <button type="button" data-fila-comprar="cartao" disabled={pending} onClick={() => buy("cartao")} className="w-full text-center text-sm text-text-muted underline-offset-2 hover:text-text-display hover:underline">
        {t("buyCard")}
      </button>
      <p className="text-xs leading-relaxed text-text-muted">{t("buyNote")}</p>
    </div>
  );
}

function PurchaseError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-sm border border-error/40 bg-error/10 p-2 text-sm text-text-body">
      {error}
    </p>
  );
}

/** Fila sem venda agora: a caixa diz quando abre, no lugar do botão. */
function ClosedNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-3 rounded-sm border border-border-subtle bg-bg-deep/60 p-3 text-sm leading-relaxed text-text-muted">
      <CalendarClock size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
      {text}
    </p>
  );
}

interface PurchaseProps {
  live: PublicLive | null;
  viewer: FilaViewer;
  offer: FilaOffer;
  quantity: number;
  setQuantity: (n: number) => void;
  onBought: () => Promise<void>;
  state: PurchaseState;
}

function Purchase({ live, viewer, offer, quantity, setQuantity, onBought, state }: PurchaseProps) {
  const t = useTranslations("fila");
  if (!offer.onSale) return <ClosedNote text={t("errors.fechada")} />;
  // Sem nenhuma fila (a fila aberta saiu do banco): a compra volta quando o PPA abrir a live.
  if (!live) return <ClosedNote text={t("closedText")} />;
  if (!viewer.loggedIn) return <Gate href="/login?next=%2Fparty" label={t("loginCta")} />;
  if (!viewer.hasSteam) return <Gate href="/vincular/steam?next=%2Fparty" label={t("steamCta")} text={t("steamText")} />;
  return <BuyForm offer={offer} quantity={quantity} setQuantity={setQuantity} onBought={onBought} state={state} />;
}

interface BuyBoxProps {
  view: QueueView;
  viewer: FilaViewer;
  offer: FilaOffer;
  initialQuantity: number;
  onBought: () => Promise<void>;
}

export function BuyBox({ view, viewer, offer, initialQuantity, onBought }: BuyBoxProps) {
  const live = view.queue.live;
  const mine = view.mine;
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(initialQuantity);
  const state: PurchaseState = { buying, setBuying, error, setError };
  // O pacote só escolhe a quantidade quando o formulário de compra está na tela.
  const canPick = offer.onSale && !!live && viewer.loggedIn && viewer.hasSteam && !mine?.pending;
  return (
    <Panel tone="gold" shadow="gold" data-fila-live={live?.status ?? "fechada"} className="space-y-4 p-4 md:p-5">
      <PriceLine offer={offer} onPack={canPick ? setQuantity : null} />
      {mine?.entries.map((entry) => (
        <MyEntryCard key={entry.id} entry={entry} dotaId={viewer.dotaId} onAir={live?.status === "ao_vivo"} />
      ))}
      {!!mine?.entries.length && <MyStatement />}
      {mine?.pending && <PendingPayment pending={mine.pending} publicKey={viewer.mpPublicKey} onChanged={onBought} />}
      {/* Com pagamento pendente (Pix ou cartão) a compra some: o pedido aberto é o caminho. */}
      {mine?.pending ? null : (
        <Purchase live={live} viewer={viewer} offer={offer} quantity={quantity} setQuantity={setQuantity} onBought={onBought} state={state} />
      )}
      <div id="fila-erro">
        <PurchaseError error={mine?.pending ? null : error} />
      </div>
    </Panel>
  );
}
