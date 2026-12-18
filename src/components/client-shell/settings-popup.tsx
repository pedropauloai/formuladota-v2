"use client";

// Popup de configurações (engrenagem no topbar). Pedro 2026-07-07: era um dropdown
// absoluto preso ao contexto de empilhamento do topbar — na home o miniperfil da
// coluna esquerda ficava POR CIMA dele. Virou um MODAL CENTRAL (estilo o menu de
// configurações do próprio Dota 2): renderizado num portal com backdrop, então
// nada da página cobre. Agrupa idioma, efeitos sonoros, atalho pro perfil e sair.

import { useEffect, useState } from "react";
import { Eye, EyeOff, User, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { signOut } from "@/app/login/actions";
import { togglePreviewMode } from "@/lib/auth/preview-mode";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/ui/dialog";
import { HubEmblem } from "./hub-emblem";
import { SoundSettings } from "./sound-settings";
import { EVENTO_CONFIGURACOES } from "./configuracoes-evento";

export function SettingsPopup({ realIsAdmin, previewActive }: { realIsAdmin: boolean; previewActive: boolean }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const isPreviewing = realIsAdmin && previewActive;

  // A busca do site (Ctrl+K) abre este modal pelo item "Configurações".
  useEffect(() => {
    const abrir = () => setOpen(true);
    window.addEventListener(EVENTO_CONFIGURACOES, abrir);
    return () => window.removeEventListener(EVENTO_CONFIGURACOES, abrir);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {/* Engrenagem no topbar — abre o modal central */}
      <Dialog.Trigger
        aria-label={t("topbar.settings")}
        className={cn(
          "flex size-8 items-center justify-center rounded-md transition-colors",
          isPreviewing
            ? "text-warning hover:bg-warning/10 hover:text-warning data-[popup-open]:bg-warning/10"
            : "text-white/60 hover:bg-white/5 hover:text-white data-[popup-open]:bg-white/10 data-[popup-open]:text-white",
        )}
      >
        <HubEmblem kind="settings" className="size-[18px]" />
      </Dialog.Trigger>

      <Dialog.Content variant="centered" className="max-w-sm">
        <Dialog.Title>{t("topbar.settings")}</Dialog.Title>

        {/* Idioma */}
        <div className="mt-[var(--space-4)]">
          <p className="mb-2 font-display text-[11px] font-semibold uppercase tracking-wide text-text-faded">
            {t("common.language")}
          </p>
          <LanguageSwitcher />
        </div>

        {/* Efeitos sonoros: liga/desliga e volume (Pedro 18/11/2026) */}
        <SoundSettings />

        {/* Ações — perfil, modo de visualização (admin) e sair */}
        <div className="mt-[var(--space-4)] flex flex-col gap-1 border-t border-border-subtle pt-[var(--space-4)]">
          <Link
            href="/me"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-md px-3 py-2.5 font-display text-[13px] text-text-body transition-colors hover:bg-bg-elevated"
          >
            <User size={14} aria-hidden="true" /> {t("topbar.myProfile")}
          </Link>
          {realIsAdmin && (
            <form action={togglePreviewMode}>
              <button
                type="submit"
                data-preview-mode=""
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-start font-display text-[13px] transition-colors hover:bg-bg-elevated",
                  isPreviewing ? "text-warning" : "text-text-body",
                )}
              >
                {isPreviewing ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                {t(isPreviewing ? "topbar.previewBackAria" : "topbar.previewAsUserAria")}
              </button>
            </form>
          )}
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left font-display text-[13px] text-text-muted transition-colors hover:bg-error/10 hover:text-error"
            >
              <LogOut size={14} aria-hidden="true" /> {t("topbar.signOut")}
            </button>
          </form>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
