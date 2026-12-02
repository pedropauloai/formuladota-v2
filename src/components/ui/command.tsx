"use client";

// Command: a base do menu de comandos no molde do Command do shadcn (estilo base-nova), sobre o cmdk e o Dialog do
// Base UI do próprio projeto, com a pele da marca pelos tokens e o painel de metal do kit v2. Só forma; o que a busca
// faz mora em src/components/busca.

import type { ComponentProps, ReactNode } from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Command as CommandPrimitive } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { lift, panel, v2Page } from "@/components/v2";
import { DialogBackdrop, DialogPortal } from "./dialog";

type FinalFocus = ComponentProps<typeof BaseDialog.Popup>["finalFocus"];
type InitialFocus = ComponentProps<typeof BaseDialog.Popup>["initialFocus"];

export function CommandDialog({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  initialFocus,
  finalFocus,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  /** Lido só pelo leitor de tela: o campo já diz o que se faz. */
  title: string;
  /** O campo: sem isto o foco iria ao primeiro botão do painel (o filtro de heróis, quando houver). */
  initialFocus?: InitialFocus;
  finalFocus?: FinalFocus;
  className?: string;
  children: ReactNode;
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={(aberto) => onOpenChange(aberto)} onOpenChangeComplete={onOpenChangeComplete}>
      <DialogPortal>
        <DialogBackdrop className="motion-reduce:animate-none" />
        <BaseDialog.Popup
          data-slot="command-dialog"
          initialFocus={initialFocus}
          finalFocus={finalFocus}
          className={cn(
            panel("neutral"),
            lift("dark"),
            // Em tela de 1440 de altura a busca cresce na proporção, como as páginas do design 2.0.
            v2Page,
            "fixed left-1/2 top-3 flex w-[calc(100vw-1.5rem)] max-w-[40rem] -translate-x-1/2 flex-col overflow-hidden outline-none sm:top-[12vh]",
            "data-[open]:animate-in data-[open]:fade-in-0 data-[open]:zoom-in-[0.97] data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:zoom-out-[0.97] motion-reduce:animate-none",
            className,
          )}
          style={{ zIndex: "var(--z-modal)" }}
        >
          <BaseDialog.Title className="sr-only">{title}</BaseDialog.Title>
          {children}
        </BaseDialog.Popup>
      </DialogPortal>
    </BaseDialog.Root>
  );
}

/** O fechar do leitor de tela de toque, que não tem Esc (regra do Base UI para o diálogo modal). */
export function CommandDialogClose({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <BaseDialog.Close aria-label={label} className={className}>
      {children}
    </BaseDialog.Close>
  );
}

export function Command({ className, ...props }: ComponentProps<typeof CommandPrimitive>) {
  return <CommandPrimitive data-slot="command" className={cn("flex size-full min-h-0 flex-col text-text-body", className)} {...props} />;
}

/** O campo, gravado no painel como o "Buscar amigos" do cliente: lupa à esquerda; `inicio` e `fim` ladeiam o texto. */
export function CommandInput({
  className,
  inicio,
  fim,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input> & { inicio?: ReactNode; fim?: ReactNode }) {
  return (
    <div
      data-slot="command-input-wrapper"
      className="flex min-h-14 items-center gap-2.5 border-b border-border-strong bg-bg-deep/70 px-4 shadow-[inset_0_2px_6px_rgb(0_0_0/0.45)]"
    >
      <Search size={18} aria-hidden="true" className="shrink-0 text-text-faded" />
      {inicio}
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "h-14 min-w-0 flex-1 bg-transparent font-body text-base text-text-display outline-none",
          "placeholder:font-display placeholder:text-sm placeholder:font-semibold placeholder:uppercase placeholder:tracking-[0.12em] placeholder:text-text-faded",
          className,
        )}
        {...props}
      />
      {fim}
    </div>
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn("max-h-[min(30rem,62vh)] scroll-py-2 overflow-y-auto overscroll-contain p-2 outline-none", className)}
      {...props}
    />
  );
}

/** Cabeçalho do grupo como as seções da lista de amigos do cliente: caixa-alta pequena e espaçada. */
export function CommandGroup({ className, ...props }: ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "[&_[cmdk-group-heading]]:flex [&_[cmdk-group-heading]]:items-center [&_[cmdk-group-heading]]:gap-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3",
        "[&_[cmdk-group-heading]]:font-display [&_[cmdk-group-heading]]:text-[0.7rem] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-text-faded",
        className,
      )}
      {...props}
    />
  );
}

/** Linha escolhida: a placa acende e ganha o fio vermelho da marca à esquerda, como a aba ativa da barra. */
export function CommandItem({ className, ...props }: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "relative flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-sm px-3 py-1.5 font-body text-sm text-text-body outline-none",
        "before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-brand-primary before:opacity-0",
        "data-[selected=true]:bg-text-display/[0.07] data-[selected=true]:text-text-display data-[selected=true]:before:opacity-100",
        "data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function CommandEmpty({ className, ...props }: ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty data-slot="command-empty" className={cn("px-3 py-8 text-center text-sm text-text-muted", className)} {...props} />;
}

export function CommandLoading({ className, ...props }: ComponentProps<typeof CommandPrimitive.Loading>) {
  return <CommandPrimitive.Loading data-slot="command-loading" className={cn("px-3 py-2 text-sm text-text-faded", className)} {...props} />;
}
