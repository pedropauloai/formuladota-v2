// /overlay: a página do FORMULADOTA Overlay (Windows), benefício do Battle Pass.
// O que o overlay faz, como ativar, os requisitos e o download — tudo na voz da metodologia,
// com os textos tirados do rules.json/tips.json do fork (nada inventado sobre o funcionamento).
// A página é aberta: visitante vê a explicação e o gate de login, logado sem assinar vê o
// paywall, assinante baixa. O acesso é decidido no servidor (estadoOverlay); o arquivo sai
// do R2 pela rota, e nenhuma URL do bucket chega ao navegador.
//
// Honestidade: não há captura real do overlay sobre o Dota (precisa do PC com o jogo) — o
// hero é uma ilustração, e a página diz que o primeiro teste em jogo real é contra bots.

import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, BellRing, Check, Download, Keyboard, Megaphone, Monitor, Play, ScanEye, TerminalSquare, Timer, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { languageAlternates, pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { HexBadge, lift, panel, v2Page } from "@/components/v2";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { Tela } from "@/components/planos/tela";
import { getCurrentUser } from "@/lib/supabase/server";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { OVERLAY_REQUIREMENTS } from "@/lib/overlay/constants";
import { estadoOverlay } from "@/lib/overlay/acesso";
import { DownloadCard } from "@/components/overlay/download-card";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overlay");
  return pagePreview({ title: t("metaTitle"), description: t("metaDescription"), path: "/overlay", alternates: languageAlternates("/overlay") });
}

const HERO = { src: "/overlay/hero.svg", largura: 2240, altura: 1120 };

export default async function OverlayPage() {
  const t = await getTranslations("overlay");
  const user = await getCurrentUser();
  let assinante = false;
  if (user) {
    try {
      assinante = await hasActiveBattlepass(user.id);
    } catch (err) {
      // Sem saber o estado, ninguém vê o download sumir por erro transitório: a página
      // mostra o paywall e a rota de download devolve 503 se a checagem falhar lá também.
      console.error("[overlay] conferir o Battlepass falhou:", err instanceof Error ? err.message : err);
    }
  }
  const estado = estadoOverlay({ logado: !!user, assinante });

  const recursos: Array<{ icone: LucideIcon; titulo: string; texto: string }> = [
    { icone: BellRing, titulo: t("featureRemindersTitle"), texto: t("featureRemindersText") },
    { icone: Timer, titulo: t("featureStripTitle"), texto: t("featureStripText") },
    { icone: Users, titulo: t("featureDraftTitle"), texto: t("featureDraftText") },
    { icone: Megaphone, titulo: t("featureVoiceTitle"), texto: t("featureVoiceText") },
    { icone: ScanEye, titulo: t("featureScreenTitle"), texto: t("featureScreenText") },
  ];
  const passos: Array<{ icone: LucideIcon; titulo: string; texto: string }> = [
    { icone: Download, titulo: t("step1Title"), texto: t("step1Text") },
    { icone: Play, titulo: t("step2Title"), texto: t("step2Text") },
    { icone: TerminalSquare, titulo: t("step3Title"), texto: t("step3Text") },
    { icone: Monitor, titulo: t("step4Title"), texto: t("step4Text") },
    { icone: Check, titulo: t("step5Title"), texto: t("step5Text") },
  ];
  const atalhos: Array<{ teclas: string; texto: string }> = [
    { teclas: "Ctrl+Shift+O", texto: t("hotkeyToggle") },
    { teclas: "Ctrl+Alt+R", texto: t("hotkeyRoshan") },
    { teclas: "Ctrl+Alt+T", texto: t("hotkeyTormentor") },
    { teclas: "Ctrl+Alt+E", texto: t("hotkeyEnemies") },
    { teclas: "Ctrl+Shift+M", texto: t("hotkeyMute") },
  ];
  // Exemplos literais do rules.json do overlay (patch 7.42a), com o horário no lugar de {at}.
  const citacoes = [
    t("voiceQuote1"),
    t("voiceQuote2", { at: "4:00" }),
    t("voiceQuote3", { at: "15:00" }),
    t("voiceQuote4", { at: "5:00" }),
  ];

  return (
    <ClientShell currentRoute="/overlay">
      <div className={cn(v2Page, "relative overflow-x-clip pb-24")}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-[radial-gradient(50%_60%_at_72%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_72%)]"
        />
        <div className={cn(WRAP, "relative space-y-20 md:space-y-28")}>
          <header className="space-y-6 pt-6 md:pt-10">
            <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-gold">{t("eyebrow")}</p>
            <h1 className={SECTION_TITLE}>{t("title")}</h1>
            <p className={SECTION_LEAD}>{t("subtitle")}</p>
            <Tela captura={HERO} alt={t("heroAlt")} legenda={t("heroCaption")} prioridade tamanhos="(min-width: 1024px) 60vw, 100vw" />
          </header>

          <DownloadCard estado={estado} />

          <section aria-labelledby="overlay-primeira" className={lift("gold")}>
            <div className={cn(panel("gold"), "flex gap-4 p-6 md:p-8")}>
              <HexBadge size={52}>
                <AlertTriangle size={22} className="text-gold" aria-hidden="true" />
              </HexBadge>
              <div className="min-w-0 space-y-3">
                <h2 id="overlay-primeira" className={CARD_TITLE}>
                  {t("firstVersionTitle")}
                </h2>
                <p className={SECTION_LEAD}>{t("firstVersionText")}</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="overlay-faz" className="space-y-8">
            <header className="space-y-3">
              <h2 id="overlay-faz" className={SECTION_TITLE}>
                {t("whatTitle")}
              </h2>
              <p className={SECTION_LEAD}>{t("whatLead")}</p>
            </header>
            <ul className="grid gap-6 md:grid-cols-2">
              {recursos.map((r) => (
                <li key={r.titulo} className={cn(panel("neutral"), "space-y-3 p-6")}>
                  <r.icone size={22} className="text-gold" aria-hidden="true" />
                  <h3 className={CARD_TITLE}>{r.titulo}</h3>
                  <p className="font-body text-sm leading-relaxed text-text-body">{r.texto}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="overlay-voz" className="space-y-8">
            <header className="space-y-3">
              <h2 id="overlay-voz" className={SECTION_TITLE}>
                {t("voiceTitle")}
              </h2>
              <p className={SECTION_LEAD}>{t("voiceLead")}</p>
            </header>
            <ul className="grid gap-4 md:grid-cols-2">
              {citacoes.map((c) => (
                <li key={c} className={cn(panel("neutral"), "border-l-2 border-l-gold p-5")}>
                  <blockquote className="font-body text-base italic leading-relaxed text-text-display">“{c}”</blockquote>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="overlay-ativar" className="space-y-8">
            <header className="space-y-3">
              <h2 id="overlay-ativar" className={SECTION_TITLE}>
                {t("howTitle")}
              </h2>
              <p className={SECTION_LEAD}>{t("howLead")}</p>
            </header>
            <ol className="space-y-4">
              {passos.map((p, i) => (
                <li key={p.titulo} className={cn(panel("neutral"), "flex gap-4 p-6")}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-gold/15 font-display-condensed text-xl font-bold text-gold" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="min-w-0 space-y-2">
                    <h3 className={CARD_TITLE}>
                      <p.icone size={18} className="mr-2 inline text-gold" aria-hidden="true" />
                      {p.titulo}
                    </h3>
                    <p className="font-body text-sm leading-relaxed text-text-body">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="overlay-atalhos" className="space-y-8">
            <header className="space-y-3">
              <h2 id="overlay-atalhos" className={SECTION_TITLE}>
                {t("hotkeysTitle")}
              </h2>
            </header>
            <ul className={cn(panel("neutral"), "divide-y divide-border-subtle")}>
              {atalhos.map((a) => (
                <li key={a.teclas} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4">
                  <kbd className="rounded-sm border border-border-subtle bg-bg-elevated px-2 py-1 font-mono text-xs font-bold text-text-display">
                    {a.teclas}
                  </kbd>
                  <span className="font-body text-sm text-text-body">{a.texto}</span>
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2 font-body text-sm leading-relaxed text-text-body">
              <Keyboard size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <code className="break-all rounded-sm bg-bg-elevated px-1.5 py-0.5 font-mono text-xs">{t("simulateText")}</code>
            </p>
          </section>

          <section aria-labelledby="overlay-requisitos" className="space-y-8">
            <header className="space-y-3">
              <h2 id="overlay-requisitos" className={SECTION_TITLE}>
                {t("requirementsTitle")}
              </h2>
            </header>
            <ul className="space-y-3">
              {OVERLAY_REQUIREMENTS.map((r) => (
                <li key={r} className="flex items-center gap-3 font-body text-base text-text-body">
                  <Check size={18} className="shrink-0 text-success" aria-hidden="true" />
                  {r}
                </li>
              ))}
            </ul>
            <p className="font-body text-sm leading-relaxed text-text-faded">{t("requirementsNote")}</p>
            <h3 className={CARD_TITLE}>{t("removeTitle")}</h3>
            <p className="font-body text-sm leading-relaxed text-text-body">
              <code className="break-all rounded-sm bg-bg-elevated px-1.5 py-0.5 font-mono text-xs">{t("removeText")}</code>
            </p>
          </section>
        </div>
      </div>
    </ClientShell>
  );
}
