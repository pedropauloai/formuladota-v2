"use client";

// Em telas compactas a gaveta contém também os links de Atalhos do desktop.
// O portal do Base UI mantém o foco na gaveta e devolve-o ao gatilho no Esc.
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import { Link } from "@/i18n/navigation";
import { X, Monitor, MessageSquare, BookOpen, LogIn, LogOut, Palette, Bell, LineChart } from "lucide-react";
import { useTranslations } from "next-intl";
import { signOut, signInWithDiscord } from "@/app/login/actions";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { HubEmblem } from "./hub-emblem";
import { NewsPreviewEntries, type NewsPreviewEntry } from "./top-bar-news";

type Tab = { href: string; label: string; live?: boolean };

type Access = { isVisitor: boolean; showOverlay?: boolean; showMinhasPartidas?: boolean };

const shortcut = "flex min-h-11 items-center gap-2.5 px-3 font-body text-base text-text-body transition-colors hover:bg-bg-elevated hover:text-text-display focus-visible:bg-bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright";

function ShortcutLinks({ isVisitor, showOverlay, showMinhasPartidas, close }: Access & { close: () => void }) {
  const t = useTranslations();
  return (
    <>
      {!isVisitor && (
        <Link href="/colecao" onClick={close} className={shortcut}>
          <Palette size={16} aria-hidden="true" /> {t("shell.collection")}
        </Link>
      )}
      {!isVisitor && showMinhasPartidas && (
        <Link href="/me?tab=conta" onClick={close} className={shortcut}>
          <LineChart size={16} aria-hidden="true" /> {t("minhasPartidas.atalho")}
        </Link>
      )}
      {showOverlay && (
        <Link href="/overlay" onClick={close} className={shortcut}>
          <Monitor size={16} aria-hidden="true" /> FORMULADOTA Overlay
        </Link>
      )}
      <Link href="/codigo-de-conduta" onClick={close} className={shortcut}>
        <BookOpen size={16} aria-hidden="true" /> {t("shell.codeOfConduct")}
      </Link>
      <a href="https://discord.com/invite/USntaFRS6x" target="_blank" rel="noreferrer" onClick={close} className={shortcut}>
        <MessageSquare size={16} aria-hidden="true" /> {t("shell.discordOfficial")}
      </a>
    </>
  );
}

export function ShortcutsPopover({ isVisitor, showOverlay, showMinhasPartidas, className }: Access & { className: string }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("shell");
  const label = t("shortcuts");
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={className} aria-label={label} openOnHover delay={90} closeDelay={120}>
        <HubEmblem kind="shortcuts" className="size-[18px]" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={5} collisionPadding={8} className="z-[var(--z-modal)]">
          <Popover.Popup
            aria-label={label}
            className="max-h-[var(--available-height)] w-64 overflow-y-auto border border-border-strong border-t-gold bg-bg-deep p-1.5 shadow-[var(--shadow-cinematic)]"
          >
            <ShortcutLinks isVisitor={isVisitor} showOverlay={showOverlay} showMinhasPartidas={showMinhasPartidas} close={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function MobileNav({
  principalTabs,
  visibility = "lg:hidden",
  contextualTabs,
  isVisitor,
  showOverlay,
  showMinhasPartidas,
  unread = 0,
  changelogPreview = [],
}: Access & {
  principalTabs: Tab[];
  visibility?: string;
  contextualTabs: Tab[];
  unread?: number;
  changelogPreview?: NewsPreviewEntry[];
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations();
  const close = () => setOpen(false);

  return (
    <div className={visibility}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger
          aria-label={t("topbar.mainNavAria")}
          className="relative flex size-10 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/5 hover:text-white"
        >
          <HubEmblem kind="menu" className="size-5" />
          {!isVisitor && unread > 0 && (
            <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-brand-primary sm:hidden" />
          )}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[var(--z-modal)] bg-bg-deep/80 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in" />
          <Dialog.Popup className="fixed inset-y-0 left-0 z-[var(--z-modal)] flex w-[82%] max-w-[320px] flex-col border-r border-brand-primary/40 bg-bg-deep shadow-2xl shadow-black/80 motion-safe:animate-in motion-safe:slide-in-from-left motion-safe:duration-200">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <Dialog.Title className="font-display-condensed text-xl uppercase tracking-wide text-text-display">
                {t("topbar.mainNavAria")}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t("topbar.close")}
                className="flex size-10 items-center justify-center rounded-sm text-text-faded hover:bg-bg-elevated hover:text-text-body transition-colors"
              >
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </div>

            <nav aria-label={t("topbar.mainNavAria")} className="flex-1 overflow-y-auto p-2">
              {!isVisitor && (
                <div className="mb-2 border-b border-border-subtle pb-2 sm:hidden">
                  <Link href="/novidades" onClick={close} className={shortcut} aria-label={unread > 0 ? `${t("shell.news")} (${unread})` : undefined}>
                    <Bell size={16} aria-hidden="true" /> {t("shell.news")}
                    {unread > 0 && <span aria-hidden="true" className="ml-auto bg-brand-primary px-1.5 text-sm text-text-display">{unread}</span>}
                  </Link>
                  <details>
                    <summary className="min-h-11 cursor-pointer px-3 py-2.5 text-sm text-text-muted hover:text-text-display focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright">
                      {t("shell.newsPreview")}
                    </summary>
                    <NewsPreviewEntries entries={changelogPreview} close={close} />
                  </details>
                </div>
              )}
              {principalTabs.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  onClick={close}
                  className="flex min-h-[44px] items-center rounded-sm px-3 font-display-condensed text-lg uppercase tracking-[0.08em] text-text-body hover:bg-bg-elevated hover:text-text-display transition-colors"
                >
                  {tab.label}
                  {tab.live && (
                    <>
                      <span className="ml-2 inline-block size-2 rounded-full bg-brand-primary motion-safe:animate-pulse" aria-hidden="true" />
                      <span className="sr-only">{` (${t("topbar.lojaLive")})`}</span>
                    </>
                  )}
                </Link>
              ))}

              {contextualTabs.length > 0 && (
                <>
                  <div className="my-2 h-px bg-border-subtle" />
                  {contextualTabs.map((tab) => (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      onClick={close}
                      className="flex min-h-[44px] items-center rounded-sm px-3 font-display-condensed text-lg uppercase tracking-[0.08em] text-brand-primary hover:bg-bg-elevated transition-colors"
                    >
                      {tab.label}
                    </Link>
                  ))}
                </>
              )}

              <div className="my-2 h-px bg-border-subtle" />
              <p className="px-3 pt-1 font-display text-xs uppercase tracking-wider text-text-muted">{t("shell.shortcuts")}</p>
              <ShortcutLinks isVisitor={isVisitor} showOverlay={showOverlay} showMinhasPartidas={showMinhasPartidas} close={close} />
            </nav>

            <div className="flex items-center justify-between gap-2 border-t border-border-subtle p-3">
              <LanguageSwitcher />
              {isVisitor ? (
                <form action={signInWithDiscord}>
                  <button
                    type="submit"
                    className="flex min-h-[44px] items-center gap-2 rounded-md border-2 border-brand-primary bg-gradient-to-b from-brand-primary to-brand-primary-hover px-4 font-display text-sm font-bold uppercase tracking-[0.15em] text-text-display"
                  >
                    <LogIn size={16} aria-hidden="true" />
                    {t("nav.entrar")}
                  </button>
                </form>
              ) : (
                <form action={signOut}>
                  <button
                    type="submit"
                    aria-label={t("topbar.signOut")}
                    className="flex min-h-[44px] items-center gap-2 rounded-md border border-border-subtle px-4 font-body text-sm text-text-muted hover:text-text-body transition-colors"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    {t("topbar.signOut")}
                  </button>
                </form>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
