import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowDownToLine, ArrowRight, ChevronDown, CircleHelp, Clock3, Crosshair, LockKeyhole, Monitor, Play, ShieldCheck, Swords } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { ClientShell } from "@/components/client-shell/shell";
import { Link } from "@/i18n/navigation";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { estadoOverlay } from "@/lib/overlay/acesso";
import { overlaySizeLabel, OVERLAY_SHA256, OVERLAY_VERSION } from "@/lib/overlay/constants";
import { languageAlternates, pagePreview } from "@/lib/seo";
import { getCurrentUser } from "@/lib/supabase/server";
import { CAPTION, CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { CtaWarp, Panel, plate, textLink, v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import styles from "./overlay.module.css";

const KICKER = "font-display text-xs font-bold uppercase tracking-[0.16em] text-text-muted";
const WRAPPING_CTA = "min-h-11 max-w-full whitespace-normal text-center normal-case leading-snug sm:uppercase";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overlay.landing");
  return pagePreview({ title: "FORMULADOTA Overlay", description: t("summary"), path: "/overlay", alternates: languageAlternates("/overlay") });
}

export default async function OverlayPage() {
  const t = await getTranslations("overlay.landing");
  const user = await getCurrentUser();
  let assinante = false;
  if (user) {
    try {
      assinante = await hasActiveBattlepass(user.id);
    } catch (err) {
      console.error("[overlay] conferir o Battlepass falhou:", err instanceof Error ? err.message : err);
    }
  }
  const access = estadoOverlay({ logado: !!user, assinante });
  const features = [
    { id: "timers", icon: Clock3, code: "00:14", label: t("timerLabel"), name: t("timerTitle"), desc: t("timerText") },
    { id: "threats", icon: Crosshair, code: "00:38", label: t("threatLabel"), name: t("threatTitle"), desc: t("threatText") },
    { id: "draft", icon: Swords, code: "03 / 05", label: t("draftLabel"), name: t("draftTitle"), desc: t("draftText") },
  ];
  const accessCopy = access === "assinante"
    ? { head: t("downloadTitle"), text: t("downloadText") }
    : access === "semAssinatura"
      ? { head: t("memberTitle"), text: t("memberText") }
      : { head: t("loginTitle"), text: t("loginText") };

  return (
    <ClientShell currentRoute="/overlay" hideRightSidebar>
      <div className={cn(v2Page, "relative overflow-x-clip pb-[clamp(120px,12vw,160px)]")}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(55%_65%_at_35%_0%,var(--color-brand-primary-glow),transparent_72%)]" />
        <div className={cn(WRAP, "relative space-y-12 pt-6 md:space-y-16 md:pt-8")}>
          <header aria-labelledby="overlay-title" className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)] xl:gap-10">
            <div className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex min-w-0 items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-text-display">
                  <Image src="/brand/formuladota-mark.png" width={26} height={26} alt="" className="shrink-0" />
                  FORMULADOTA OVERLAY
                </p>
                <span className={cn(plate({ kind: "tag" }), "gap-1.5")}><Monitor size={13} aria-hidden="true" /> Windows · x64</span>
              </div>
              <div className="space-y-3">
                <p className={KICKER}>{t("eyebrow")}</p>
                <h1 id="overlay-title" className="text-balance font-display-condensed text-[clamp(2.6rem,6vw,4.25rem)] uppercase leading-[0.86] text-text-display">
                  {t("titleOne")} <span className="block text-gold">{t("titleTwo")}</span>
                </h1>
                <p className={SECTION_LEAD}>{t("summary")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a className={cn(plate({ kind: "brand" }), WRAPPING_CTA)} href="/overlay/preview.html">
                  <CtaWarp /><Play size={16} aria-hidden="true" /><span>{t("previewAction")}</span>
                </a>
                <a className={cn(plate({ kind: "ghost" }), WRAPPING_CTA, "tracking-wider")} href="#acesso-overlay">
                  <span>{t("downloadAction")}</span><ArrowDown size={16} aria-hidden="true" />
                </a>
              </div>
              <p className={CAPTION}>{t("heroMeta")}</p>
            </div>
            <figure className="min-w-0 space-y-2">
              <Panel className={cn(styles.scene, "relative aspect-video overflow-hidden bg-bg-deep")}>
                <Image src="/overlay/match-backdrop.webp" className="object-contain" alt="" fill priority sizes="(min-width: 2600px) 40vw, (min-width: 1024px) 55vw, 100vw" />
                <div className="absolute inset-0 bg-linear-to-b from-bg-deep/55 via-transparent to-bg-deep/40" aria-hidden="true" />
                <div className={styles.hud} aria-hidden="true">
                  <div className={cn(styles.objective, "flex items-center gap-2 border-l-2 border-gold bg-bg-deep/90 px-2 py-1 text-text-display")}>
                    <Clock3 aria-hidden="true" className="hidden size-4 shrink-0 text-gold sm:block" />
                    <div><span className="block font-display uppercase tracking-wide text-text-muted">{t("objective")}</span><b>{t("powerRune")}</b></div>
                    <strong className="text-gold tabular-nums">00:14</strong>
                  </div>
                  <div className={cn(styles.threats, "border-t-2 border-gold bg-bg-deep/90 text-text-display")}>
                    <div className="px-2 py-1 font-display uppercase tracking-wide text-text-muted">{t("enemy")}</div>
                    {[["Axe", "00:38"], ["Lion", "00:22"], ["Puck", "00:09"]].map(([name, timing]) => (
                      <div className="flex justify-between gap-2 border-t border-border-subtle px-2 py-1" key={name}><span>{name}</span><b className="text-gold tabular-nums">{timing}</b></div>
                    ))}
                  </div>
                  <span className="absolute bottom-2 left-2 bg-bg-deep/90 px-2 py-1 font-display uppercase tracking-wider text-text-display">{t("simLabel")}</span>
                </div>
              </Panel>
              <figcaption className={CAPTION}>{t("sceneCaption")}</figcaption>
            </figure>
          </header>

          <section aria-labelledby="overlay-tools" className="min-w-0 space-y-5">
            <div className="space-y-2">
              <p className={KICKER}>{t("toolsKicker")}</p>
              <h2 id="overlay-tools" className={SECTION_TITLE}>{t("toolsTitle")}</h2>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
              {features.map(({ id, icon: Icon, code, label, name, desc }, i) => (
                <Panel key={id} as="article" wrapperClassName="min-w-0" className="flex h-full min-w-0 flex-col gap-3 p-4 md:p-5">
                  <div className="flex items-center justify-between gap-3 text-gold" aria-hidden="true"><span className={KICKER}>0{i + 1}</span><Icon size={20} /></div>
                  <h3 className={CARD_TITLE}>{name}</h3>
                  <p className="font-body text-sm leading-relaxed text-text-body">{desc}</p>
                  <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border-subtle pt-3" aria-hidden="true">
                    <span className={KICKER}>{label}</span><b className="font-display text-gold tabular-nums">{code}</b>
                  </div>
                </Panel>
              ))}
            </div>
          </section>

          <Panel id="acesso-overlay" as="section" tone="gold" shadow="gold" aria-labelledby="overlay-access-title"
            className="grid scroll-mt-6 grid-cols-[minmax(0,1fr)] items-center gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-8">
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(plate({ kind: "tag", tone: "gold" }), "gap-1.5")}><LockKeyhole size={13} aria-hidden="true" /> Battle Pass</span>
                <p className={KICKER}>{t("accessKicker")}</p>
              </div>
              <h2 id="overlay-access-title" className={SECTION_TITLE}>{accessCopy.head}</h2>
              <p className={SECTION_LEAD}>{accessCopy.text}</p>
              {access === "assinante" && (
                <details className="group space-y-2 text-sm text-text-muted">
                  <summary className="flex w-fit cursor-pointer items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2">
                    {t("integrity", { version: OVERLAY_VERSION, size: overlaySizeLabel() })}
                    <ChevronDown size={14} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <code className="wrap-anywhere text-xs">SHA-256: {OVERLAY_SHA256}</code>
                </details>
              )}
            </div>
            <div className="grid min-w-0 justify-items-start gap-2">
              {access === "assinante" ? (
                <a href="/api/overlay/download" className={cn(plate({ kind: "cta" }), WRAPPING_CTA)}>
                  <CtaWarp /><ArrowDownToLine size={17} aria-hidden="true" /><span>{t("downloadAction")}</span>
                </a>
              ) : access === "semAssinatura" ? (
                <Link href="/planos" className={cn(plate({ kind: "cta" }), WRAPPING_CTA)}>
                  <CtaWarp /><span>{t("plansAction")}</span><ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : (
                <form action={signInWithDiscordReturning} className="max-w-full">
                  <input type="hidden" name="next" value="/overlay" />
                  <button className={cn(plate({ kind: "cta" }), WRAPPING_CTA)} type="submit">
                    <CtaWarp /><span>{t("loginAction")}</span><ArrowRight size={17} aria-hidden="true" />
                  </button>
                </form>
              )}
              <span className={cn(CAPTION, "flex items-center gap-1.5")}><ShieldCheck size={14} className="shrink-0" aria-hidden="true" /> {t("memberOnly")}</span>
            </div>
          </Panel>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-2 lg:gap-10">
            <section aria-labelledby="overlay-setup" className="min-w-0 space-y-3">
              <p className={KICKER}>Windows 10 / 11 · 64 bits</p>
              <h2 id="overlay-setup" className={SECTION_TITLE}>{t("setupTitle")}</h2>
              <ol className="divide-y divide-border-subtle">
                <li className={styles.step}>
                  <span className={styles.stepNumber} aria-hidden="true">01</span>
                  <div><strong className={CARD_TITLE}>{t("setupOneTitle")}</strong><p className={styles.stepText}>{t("setupOneText")}</p>
                    <p className={styles.stepText}>{t("activationHelp")}</p>
                    <Link href="/overlay/ativar" className={cn(textLink, "mt-2 whitespace-normal")}>{t("activationAction")} <ArrowRight size={14} aria-hidden="true" /></Link>
                  </div>
                </li>
                <li className={styles.step}>
                  <span className={styles.stepNumber} aria-hidden="true">02</span>
                  <div><strong className={CARD_TITLE}>{t("setupTwoTitle")}</strong><p className={styles.stepText}>{t("setupTwoText")} <code className="wrap-anywhere text-gold">-gamestateintegration</code></p></div>
                </li>
                <li className={styles.step}>
                  <span className={styles.stepNumber} aria-hidden="true">03</span>
                  <div><strong className={CARD_TITLE}>{t("setupThreeTitle")}</strong><p className={styles.stepText}>{t("setupThreeText")}</p></div>
                </li>
              </ol>
            </section>
            <section aria-labelledby="overlay-faq" className="min-w-0 space-y-3">
              <p className={cn(KICKER, "flex items-center gap-2")}><CircleHelp size={13} aria-hidden="true" /> FAQ</p>
              <h2 id="overlay-faq" className={SECTION_TITLE}>{t("faqTitle")}</h2>
              <div className="divide-y divide-border-subtle">
                {([["faqDemoQuestion", "faqDemoAnswer"], ["faqGsiQuestion", "faqGsiAnswer"], ["faqBetaQuestion", "faqBetaAnswer"]] as const).map(([question, answer]) => (
                  <details className="group py-3" key={question}>
                    <summary className="flex min-h-8 cursor-pointer items-center justify-between gap-3 font-body text-sm font-semibold text-text-display focus-visible:outline-2 focus-visible:outline-offset-2">{t(question)} <ChevronDown size={18} className="shrink-0 text-gold group-open:rotate-180" aria-hidden="true" /></summary>
                    <p className={styles.stepText}>{t(answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </ClientShell>
  );
}
