"use client";

// Pix fora da loja (tecla P, decisão 31 de docs/loja/fila-da-party.md): quem mandou Pix pelo LivePix ou
// direto para o PPA ganha o saldo de partidas. O PPA acha a pessoa (a busca da cortesia, que aqui acha
// também quem não vinculou a Steam) e digita o valor que recebeu; as partidas seguem o preço da loja até
// ele mudar à mão. Registrar pede um segundo toque: o pedido pago entra na receita e a mesa não o desfaz.

import { useState, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { HandCoins } from "lucide-react";
import type { PlayerHit } from "@/lib/loja/fila/admin-search";
import { formatPrice } from "@/lib/loja/money";
import {
  PIX_FORA_MAX_CENTS,
  PIX_FORA_MAX_DAYS,
  PIX_FORA_ORIGENS,
  PIX_FORA_ORIGEM_ROTULO,
  parseReais,
  suggestMatches,
  type PartyPrice,
  type PixForaOrigem,
} from "@/lib/loja/pix-fora";
import { cn } from "@/lib/utils";
import { registrarPixFora } from "./cortesia-actions";
import { ChosenPlayer, PlayerSearch } from "./player-search";
import { MatchStepper, OpButton, POPUP } from "./ui";
import { useAction } from "./use-console";

type When = "agora" | "ontem" | "outro";
const WHEN: { key: When; label: string }[] = [
  { key: "agora", label: "Agora" },
  { key: "ontem", label: "Ontem" },
  { key: "outro", label: "Outro dia" },
];
const ORIGINS = PIX_FORA_ORIGENS.map((key) => ({ key, label: PIX_FORA_ORIGEM_ROTULO[key] }));
const DAY_MS = 24 * 60 * 60 * 1000;
const FIELD = "rounded-[var(--radius-button)] border border-white/10 bg-bg-deep text-sm text-text-display focus:border-white/25 focus:outline-none";

interface CustomDate {
  value: string;
  min: string;
  max: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const plural = (n: number) => `${n} ${n === 1 ? "partida" : "partidas"}`;

/** A hora no formato do campo de data e hora do navegador, no fuso de quem registra. */
function localInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Outro dia" abre em agora, e o campo vai de 60 dias atrás até agora, como a função do banco. */
function freshCustom(): CustomDate {
  const now = Date.now();
  return { value: localInput(now), min: localInput(now - PIX_FORA_MAX_DAYS * DAY_MS), max: localInput(now) };
}

/** Quando o Pix chegou, para a ação: null é agora, pela hora do servidor; data inválida, o servidor recusa. */
function paidAtFor(when: When, custom: CustomDate | null): string | null {
  if (when === "agora") return null;
  if (when === "ontem") return new Date(Date.now() - DAY_MS).toISOString();
  const at = new Date(custom?.value ?? "");
  return Number.isFinite(at.getTime()) ? at.toISOString() : "";
}

/** O rascunho do Pix. Toda mudança desfaz o "Confirmar": o segundo toque confirma o que está na tela. */
function usePixDraft(defaultAmount: string, offer: PartyPrice | null) {
  const [amount, setAmount] = useState(defaultAmount);
  const [manual, setManual] = useState<number | null>(null);
  const [origem, setOrigem] = useState<PixForaOrigem>("livepix");
  const [when, setWhen] = useState<When>("agora");
  const [custom, setCustom] = useState<CustomDate | null>(null);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const edit =
    <T,>(apply: (value: T) => void) =>
    (value: T) => {
      setConfirming(false);
      apply(value);
    };
  const cents = parseReais(amount);
  const validAmount = cents !== null && cents >= 1 && cents <= PIX_FORA_MAX_CENTS;
  const suggested = validAmount ? suggestMatches(cents, offer) : 0;
  return {
    amount,
    cents: validAmount ? cents : null,
    suggested,
    // As partidas seguem o valor até o PPA mexer nelas; mudar o valor volta a seguir.
    matches: manual ?? Math.max(1, suggested),
    origem,
    when,
    custom,
    note,
    confirming,
    dateOk: when !== "outro" || (!!custom && Number.isFinite(new Date(custom.value).getTime())),
    confirm: () => setConfirming(true),
    setAmount: edit((text: string) => {
      setAmount(text);
      setManual(null);
    }),
    setMatches: edit((n: number) => setManual(n)),
    setOrigem: edit(setOrigem),
    setNote: edit(setNote),
    setCustomValue: edit((value: string) => setCustom((c) => (c ? { ...c, value } : c))),
    pickWhen: edit((next: When) => {
      setWhen(next);
      if (next !== "outro") return;
      const fresh = freshCustom();
      setCustom((c) => c ?? fresh);
    }),
  };
}

type PixDraft = ReturnType<typeof usePixDraft>;

function Segmented<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-[var(--radius-button)] border border-white/10 p-0.5" role="group" aria-label={name} data-fila-pix-grupo={name}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn("h-8 flex-1 whitespace-nowrap rounded-[4px] px-2.5 text-sm transition-colors", value === o.key ? "bg-white/[0.1] text-text-display" : "text-text-muted hover:text-text-display")}
          data-opcao={o.key}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="pt-2 text-[15px] text-text-body">{label}</span>
      <div className="min-w-0">{children}</div>
    </>
  );
}

/** A única linha de apoio, porque é dinheiro: quanto o valor paga na loja, ou o que há de errado com ele. */
function PriceLine({ draft, priced }: { draft: PixDraft; priced: boolean }) {
  if (!draft.amount.trim()) return null;
  const typed = parseReais(draft.amount);
  const error = typed === null ? "Digite o valor como 52,50." : typed < 1 ? "Digite um valor acima de zero." : typed > PIX_FORA_MAX_CENTS ? `Até ${formatPrice(PIX_FORA_MAX_CENTS)} por registro.` : null;
  if (error) return <p className="pt-1.5 text-sm text-error">{error}</p>;
  if (!priced || draft.cents === null) return null;
  const paid = draft.suggested > 0 ? `pagam ${plural(draft.suggested)} na loja` : "não pagam uma partida na loja";
  return (
    <p className="pt-1.5 text-sm text-text-muted" data-fila-pix-sugestao={draft.suggested}>
      {formatPrice(draft.cents)} {paid}.
    </p>
  );
}

function AmountInput({ draft }: { draft: PixDraft }) {
  return (
    <label className="flex h-11 items-center gap-1.5 rounded-[var(--radius-button)] border border-white/10 bg-bg-deep px-3 focus-within:border-white/25">
      <span className="text-sm text-text-muted">R$</span>
      <input
        autoFocus
        value={draft.amount}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        placeholder="0,00"
        aria-label="Valor recebido"
        onChange={(e) => draft.setAmount(e.target.value)}
        className="min-w-0 flex-1 bg-transparent font-display-condensed text-[1.75rem] leading-none tabular-nums text-gold placeholder:text-text-faded focus:outline-none"
        data-fila-pix-valor
      />
    </label>
  );
}

function WhenPicker({ draft }: { draft: PixDraft }) {
  const custom = draft.custom;
  return (
    <>
      <Segmented name="quando" value={draft.when} options={WHEN} onChange={draft.pickWhen} />
      {draft.when === "outro" && custom && (
        <input
          type="datetime-local"
          value={custom.value}
          min={custom.min}
          max={custom.max}
          aria-label="Data e hora do Pix"
          onChange={(e) => draft.setCustomValue(e.target.value)}
          className={cn(FIELD, "mt-2 h-10 w-full px-2.5 [color-scheme:dark]")}
          data-fila-pix-data
        />
      )}
    </>
  );
}

interface PixFormProps {
  player: PlayerHit;
  offer: PartyPrice | null;
  /** Sem estas duas, o formulário fica parado na tela (a prévia da mesa). */
  onChangePlayer?: () => void;
  onDone?: () => void;
  defaultAmount?: string;
}

export function PixForm({ player, offer, onChangePlayer, onDone, defaultAmount = "" }: PixFormProps) {
  const draft = usePixDraft(defaultAmount, offer);
  const { pending, run } = useAction();
  const { cents, matches } = draft;
  const submit = () => {
    if (cents === null || !draft.dateOk || pending) return;
    if (!draft.confirming) {
      draft.confirm();
      return;
    }
    const pix = { userId: player.userId, amountCents: cents, matches, origem: draft.origem, paidAt: paidAtFor(draft.when, draft.custom), observacao: draft.note };
    run({ action: () => registrarPixFora(pix), success: `Pix de ${player.name} registrado: ${plural(matches)}.`, onDone });
  };
  return (
    <form
      className="space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      data-fila-pix-form
    >
      <ChosenPlayer player={player} onChange={onChangePlayer} />
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3">
        <Row label="Valor recebido">
          <AmountInput draft={draft} />
          <PriceLine draft={draft} priced={offer !== null} />
        </Row>
        <Row label="Partidas">
          <MatchStepper value={matches} onChange={draft.setMatches} label="Partidas do Pix" />
        </Row>
        <Row label="De onde veio">
          <Segmented name="origem" value={draft.origem} options={ORIGINS} onChange={draft.setOrigem} />
        </Row>
        <Row label="Quando chegou">
          <WhenPicker draft={draft} />
        </Row>
      </div>
      <input
        value={draft.note}
        maxLength={300}
        placeholder="Observação (opcional)"
        aria-label="Observação"
        onChange={(e) => draft.setNote(e.target.value)}
        className={cn(FIELD, "h-10 w-full px-2.5 placeholder:text-text-faded")}
        data-fila-pix-observacao
      />
      <OpButton type="submit" tone="go" size="md" className="w-full" disabled={cents === null || !draft.dateOk} pending={pending} data-fila-pix-registrar>
        {draft.confirming && cents !== null ? `Confirmar: ${formatPrice(cents)} por ${plural(matches)}` : "Registrar Pix"}
      </OpButton>
    </form>
  );
}

function PixFinder({ offer, onClose }: { offer: PartyPrice | null; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [player, setPlayer] = useState<PlayerHit | null>(null);
  if (!player) return <PlayerSearch query={query} setQuery={setQuery} onPick={setPlayer} withoutSteam />;
  return <PixForm player={player} offer={offer} onChangePlayer={() => setPlayer(null)} onDone={onClose} />;
}

export function OutsidePix({ open, setOpen, offer }: { open: boolean; setOpen: (open: boolean) => void; offer: PartyPrice | null }) {
  return (
    <Popover.Root open={open} onOpenChange={(next) => setOpen(next)}>
      <Popover.Trigger render={<OpButton tone="neutral" size="sm" kbd="P" icon={<HandCoins size={15} aria-hidden="true" />} data-fila-registrar-pix />}>
        Registrar Pix
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-[var(--z-system)]">
          <Popover.Popup className={cn(POPUP, "w-[460px] max-w-[calc(100vw-2rem)] p-0")}>{open && <PixFinder offer={offer} onClose={() => setOpen(false)} />}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
