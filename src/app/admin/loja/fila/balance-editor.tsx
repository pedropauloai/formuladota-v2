"use client";

// O saldo de partidas de uma pessoa, que se muda de uma vez: clicar no saldo (ou "Mudar saldo" no
// menu) abre o número para digitar ou ajustar com - e + (setas do teclado também), e Enter salva. O
// aviso oferece desfazer. Zero tira a pessoa da fila e da party, e pede um segundo toque.

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { Minus, Plus, Wallet } from "lucide-react";
import type { MenuAction } from "@/components/ui/context-menu";
import type { AdminQueueEntry } from "@/lib/loja/fila/admin";
import { MAX_BALANCE, parseBalance } from "@/lib/loja/fila/mesa";
import { cn } from "@/lib/utils";
import { mudarSaldo } from "./cortesia-actions";
import { OpButton, POPUP } from "./ui";
import { useAction } from "./use-console";

/** "Mudar saldo" no menu da pessoa: abre o editor depois que o menu fecha (o menu devolve o foco ao "⋯"). */
export function balanceAction(entry: AdminQueueEntry, onEdit: () => void, separatorBefore: boolean): MenuAction[] {
  // A entrada antiga do Battlepass vale pelo dia, sem saldo de partidas.
  if (entry.battlepass) return [];
  return [{ key: "saldo", label: "Mudar saldo", icon: <Wallet size={16} />, separatorBefore, testId: "mudar-saldo", run: () => window.setTimeout(onEdit, 0) }];
}

const STEP =
  "inline-flex size-10 items-center justify-center rounded-[var(--radius-button)] border border-white/10 text-text-display transition-colors hover:border-white/25 disabled:pointer-events-none disabled:opacity-30";

function StepButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={STEP} disabled={disabled} onClick={onClick} aria-label={label}>
      {children}
    </button>
  );
}

function BalanceForm({ entry, inputRef, onDone }: { entry: AdminQueueEntry; inputRef: RefObject<HTMLInputElement | null>; onDone: () => void }) {
  const current = entry.matches - entry.played;
  const [text, setText] = useState(String(current));
  const [confirmZero, setConfirmZero] = useState(false);
  const { pending, run } = useAction();
  const value = parseBalance(text);
  const zero = value === 0;
  const changed = value !== null && value !== current;

  const change = (next: string) => {
    setText(next);
    setConfirmZero(false);
  };
  const step = (delta: number) => change(String(Math.min(MAX_BALANCE, Math.max(0, (value ?? current) + delta))));
  const save = () => {
    if (!changed || value === null) return;
    if (zero && !confirmZero) {
      setConfirmZero(true);
      return;
    }
    run({
      action: () => mudarSaldo(entry.id, value),
      success: zero ? `${entry.name} saiu da fila, com o saldo zerado.` : `${entry.name}: saldo de ${current} para ${value}.`,
      undo: zero ? undefined : () => mudarSaldo(entry.id, current),
      onDone,
    });
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      data-fila-saldo-editor
    >
      <div className="flex items-center justify-between gap-2">
        <StepButton label="Uma partida a menos" disabled={pending || value === 0} onClick={() => step(-1)}>
          <Minus size={16} aria-hidden="true" />
        </StepButton>
        <input
          ref={inputRef}
          value={text}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          aria-label={`Saldo de ${entry.name}`}
          onChange={(e) => change(e.target.value.replace(/\D/g, "").slice(0, 2))}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            step(e.key === "ArrowUp" ? 1 : -1);
          }}
          className="h-12 w-20 rounded-[var(--radius-button)] border border-white/10 bg-bg-deep text-center font-display-condensed text-[2rem] leading-none tabular-nums text-gold focus:border-white/30 focus:outline-none"
          data-fila-saldo-numero
        />
        <StepButton label="Uma partida a mais" disabled={pending || (value ?? current) >= MAX_BALANCE} onClick={() => step(1)}>
          <Plus size={16} aria-hidden="true" />
        </StepButton>
      </div>
      <OpButton type="submit" tone={zero ? "danger" : "go"} size="md" className="w-full" disabled={!changed} pending={pending} data-fila-saldo-salvar>
        {zero ? (confirmZero ? "Confirmar: tirar da fila" : "Zerar o saldo") : "Salvar"}
      </OpButton>
    </form>
  );
}

interface BalanceEditorProps {
  entry: AdminQueueEntry;
  /** Aberto também pelo "Mudar saldo" do menu da pessoa. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

/** "saldo 7" que abre o editor ali mesmo. */
export function BalanceEditor({ entry, open, onOpenChange, className }: BalanceEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const left = entry.matches - entry.played;
  return (
    <Popover.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Popover.Trigger
        render={
          <button
            type="button"
            aria-label={`Mudar o saldo de ${entry.name} (${left})`}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "-mx-1 inline-flex shrink-0 items-center gap-1 rounded-[4px] px-1 text-sm text-text-muted transition-colors hover:bg-white/[0.07] hover:text-text-display",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-play-primary data-[popup-open]:bg-white/[0.07] data-[popup-open]:text-text-display",
              className
            )}
            data-fila-saldo={left}
          />
        }
      >
        saldo <b className="font-semibold text-text-body">{left}</b>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-[var(--z-system)]">
          {/* O clique dentro do editor não abre nem fecha os detalhes da linha (o portal repassa o clique para ela). */}
          <Popover.Popup initialFocus={inputRef} className={cn(POPUP, "w-60 p-3")} onClick={(e) => e.stopPropagation()}>
            {open && <BalanceForm entry={entry} inputRef={inputRef} onDone={() => onOpenChange(false)} />}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
