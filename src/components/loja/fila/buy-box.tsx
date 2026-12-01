"use client";

// Compra de partidas, a coluna do meio da /fila. O pacote de 10 vem escolhido e em destaque (pedido do PPA de
// 01/12/2026: quem compra paga R$ 12 em vez de R$ 15, e a compra por impulso rende mais para os dois); a
// partida avulsa fica logo abaixo, e outra quantidade numa linha. Pix e cartão são dois botões do mesmo
// tamanho. Sem login ou sem Steam, o botão leva a resolver isso e voltar com a quantidade escolhida. Com
// pagamento pendente (Pix ou cartão), o pedido aberto ocupa o lugar da compra.

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, CreditCard, LogIn, Minus, Plus } from "lucide-react";
import { useSound } from "@/lib/sound/hooks";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/loja/money";
import { unitCentsFor, type VolumePrice } from "@/lib/loja/pricing";
import { garantirVaga } from "@/app/fila/actions";
import type { PublicLive, QueueView } from "@/lib/loja/fila/model";
import { CtaWarp, Panel, plate } from "@/components/v2";
import { BrandGlyph } from "@/components/loja/brand-glyph";
import { cn } from "@/lib/utils";
import { PendingPayment } from "./my-status";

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

const totalFor = (count: number, offer: FilaOffer) => unitCentsFor(count, offer.priceCents, offer.volume) * count;

interface OptionProps {
  count: number;
  offer: FilaOffer;
  selected: boolean;
  featured?: boolean;
  onSelect: () => void;
}

/** Uma escolha de quantidade: o pacote (grande, com o preço de cada e a economia) ou a partida avulsa. */
function Option({ count, offer, selected, featured = false, onSelect }: OptionProps) {
  const t = useTranslations("fila");
  const total = totalFor(count, offer);
  const saving = offer.priceCents * count - total;
  const data = featured ? { "data-fila-pacote": count } : { "data-fila-opcao": count };
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      {...data}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-sm border text-left transition-colors",
        featured ? "px-4 py-3.5" : "px-4 py-2.5",
        selected
          ? "border-gold bg-gold/10 shadow-[inset_0_0_0_1px_var(--color-gold),0_0_24px_-8px_var(--fd-raw-gold-glow)]"
          : "border-border-subtle bg-bg-deep/50 hover:border-border-strong hover:bg-bg-elevated/60"
      )}
    >
      <span className="min-w-0">
        <span className={cn("block font-display-condensed uppercase leading-none text-text-display", featured ? "text-[2rem] sm:text-[2.5rem]" : "text-[1.7rem]")}>
          {t("optionMatches", { count })}
        </span>
        {featured && <span className="mt-1.5 block text-sm text-text-body">{t("optionEach", { price: formatPrice(total / count) })}</span>}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className={cn("font-display-condensed leading-none tabular-nums text-gold", featured ? "text-[2.2rem] sm:text-[2.7rem]" : "text-[1.8rem]")}>{formatPrice(total)}</span>
        {saving > 0 && <span className={plate({ kind: "tag", tone: "gold" })}>{t("optionSaving", { price: formatPrice(saving) })}</span>}
      </span>
    </button>
  );
}

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const t = useTranslations("fila");
  const button = cn(plate({ kind: "ghost", small: true }), "size-9 px-0");
  return (
    <div className="flex items-center justify-between gap-3 rounded-sm border border-border-subtle px-3 py-1.5">
      <span className="text-sm text-text-body">{t("otherQuantity")}</span>
      <div className="flex items-center gap-2">
        <button type="button" className={button} aria-label={t("fewer")} disabled={value <= 1} onClick={() => onChange(value - 1)}>
          <Minus size={14} aria-hidden="true" />
        </button>
        <output aria-live="polite" className="w-8 text-center font-display-condensed text-[1.8rem] leading-none text-text-display">
          {value}
        </output>
        <button type="button" className={button} aria-label={t("more")} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** As escolhas: o pacote em destaque, a avulsa e outra quantidade. */
function Choices({ offer, quantity, setQuantity }: { offer: FilaOffer; quantity: number; setQuantity: (n: number) => void }) {
  const t = useTranslations("fila");
  const pack = offer.volume && offer.volume.minQuantity <= offer.maxQuantity ? offer.volume.minQuantity : null;
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={t("buyTitle")} className="space-y-2">
        {pack && <Option count={pack} offer={offer} selected={quantity === pack} featured onSelect={() => setQuantity(pack)} />}
        <Option count={1} offer={offer} selected={quantity === 1} onSelect={() => setQuantity(1)} />
      </div>
      {offer.maxQuantity > 1 && <Stepper value={quantity} max={offer.maxQuantity} onChange={setQuantity} />}
    </div>
  );
}

function Gate({ href, label, text }: { href: string; label: string; text?: string }) {
  return (
    <div className="space-y-2">
      <a href={href} className={plate({ kind: "brand", large: true, block: true })}>
        <CtaWarp />
        <LogIn size={18} aria-hidden="true" /> {label}
      </a>
      {text && <p className="text-xs leading-relaxed text-text-muted">{text}</p>}
    </div>
  );
}

/** Fila sem venda agora: a caixa diz quando abre, no lugar da compra. */
function ClosedNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-3 rounded-sm border border-border-subtle bg-bg-deep/60 p-3 text-sm leading-relaxed text-text-muted">
      <CalendarClock size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
      {text}
    </p>
  );
}

interface PayProps {
  count: number;
  total: number;
  locked: boolean;
  onBought: () => Promise<void>;
  setError: (error: string | null) => void;
}

/** O total e os dois jeitos de pagar, do mesmo tamanho. */
function Pay({ count, total, locked, onBought, setError }: PayProps) {
  const t = useTranslations("fila");
  const play = useSound();
  const [buying, setBuying] = useState<"pix" | "cartao" | null>(null);
  const [, startTransition] = useTransition();
  const buy = (method: "pix" | "cartao") => {
    setBuying(method);
    setError(null);
    startTransition(async () => {
      const result = await garantirVaga(count, method).catch(() => ({ ok: false as const, error: "pagamento" as const }));
      play(result.ok ? "confirm" : "error");
      if (!result.ok) setError(t(`errors.${result.error}`));
      await onBought();
      setBuying(null);
    });
  };
  const disabled = locked || buying !== null;
  return (
    <div className="space-y-2">
      <p className="flex items-baseline justify-between gap-3 border-t border-border-subtle pt-3">
        <span className="text-sm text-text-body" data-fila-resumo={count}>
          {t("optionMatches", { count })}
        </span>
        <span className="font-display-condensed text-[2rem] leading-none tabular-nums text-text-display">{formatPrice(total)}</span>
      </p>
      <button type="button" data-fila-comprar="pix" data-fila-total={total} disabled={disabled} onClick={() => buy("pix")} className={plate({ kind: "cta", large: true, block: true })}>
        <CtaWarp />
        <BrandGlyph brand="pix" mono size={20} />
        {buying === "pix" ? t("buying") : t("payPix")}
      </button>
      <button type="button" data-fila-comprar="cartao" data-fila-total={total} disabled={disabled} onClick={() => buy("cartao")} className={plate({ kind: "ghost", large: true, block: true })}>
        <CreditCard size={20} aria-hidden="true" />
        {buying === "cartao" ? t("buyingCard") : t("payCard")}
      </button>
      <p className="text-xs leading-relaxed text-text-muted">
        {locked ? t("previewLocked") : t("buyNote")}{" "}
        <Link href="/termos" className="underline underline-offset-2 hover:text-text-body">
          {t("termsLink")}
        </Link>
      </p>
    </div>
  );
}

interface PurchaseProps {
  live: PublicLive | null;
  viewer: FilaViewer;
  offer: FilaOffer;
  preview: boolean;
  onBought: () => Promise<void>;
  initialQuantity: number;
}

function Purchase({ live, viewer, offer, preview, onBought, initialQuantity }: PurchaseProps) {
  const t = useTranslations("fila");
  const [quantity, setQuantity] = useState(initialQuantity);
  const [error, setError] = useState<string | null>(null);
  if (!offer.onSale) return <ClosedNote text={t("errors.fechada")} />;
  // Sem nenhuma fila (a fila aberta saiu do banco): a compra volta quando o PPA abrir a live.
  if (!live) return <ClosedNote text={t("closedText")} />;
  const count = Math.max(1, Math.min(quantity, Math.max(1, offer.maxQuantity)));
  const next = encodeURIComponent(`/fila?qtd=${count}`);
  return (
    <div className="space-y-3">
      <Choices offer={offer} quantity={count} setQuantity={setQuantity} />
      {!preview && !viewer.loggedIn ? (
        <Gate href={`/login?next=${next}`} label={t("loginCta")} />
      ) : !preview && !viewer.hasSteam ? (
        <Gate href={`/vincular/steam?next=${next}`} label={t("steamCta")} text={t("steamText")} />
      ) : (
        <Pay count={count} total={totalFor(count, offer)} locked={preview} onBought={onBought} setError={setError} />
      )}
      {error && (
        <p role="alert" className="rounded-sm border border-error/40 bg-error/10 p-2 text-sm text-text-body">
          {error}
        </p>
      )}
    </div>
  );
}

interface BuyBoxProps {
  view: QueueView;
  viewer: FilaViewer;
  offer: FilaOffer;
  initialQuantity: number;
  onBought: () => Promise<void>;
  /** Prévia de comprador do admin: a compra aparece, travada. */
  preview?: boolean;
  className?: string;
}

export function BuyBox({ view, viewer, offer, initialQuantity, onBought, preview = false, className }: BuyBoxProps) {
  const t = useTranslations("fila");
  const live = view.queue.live;
  const pending = preview ? null : view.mine?.pending;
  return (
    <Panel tone="gold" shadow="gold" className="h-full space-y-4 p-5" wrapperClassName={className}>
      <h2 className="font-display-condensed text-[1.9rem] uppercase leading-none text-text-display">{t("buyTitle")}</h2>
      {/* Com pagamento pendente (Pix ou cartão), a compra some: o pedido aberto é o caminho. */}
      {pending ? (
        <PendingPayment pending={pending} publicKey={viewer.mpPublicKey} onChanged={onBought} />
      ) : (
        <Purchase live={live} viewer={viewer} offer={offer} preview={preview} onBought={onBought} initialQuantity={initialQuantity} />
      )}
    </Panel>
  );
}
