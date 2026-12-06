import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDownToLine, ArrowRight, ChevronDown, CircleHelp, Clock3, Crosshair, LockKeyhole, Monitor, Swords } from "lucide-react";
import { getMessages, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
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
import { OverlayDemo } from "./overlay-demo";

const KICKER = "font-display text-xs font-bold uppercase tracking-[0.16em] text-text-muted";
const WRAPPING_CTA = "min-h-11 max-w-full whitespace-normal text-center normal-case leading-snug sm:uppercase";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overlay.landing");
  return pagePreview({ title: "FORMULADOTA Overlay", description: t("summary"), path: "/overlay", alternates: languageAlternates("/overlay") });
}

export default async function OverlayPage({ searchParams }: { searchParams: Promise<{ baixar?: string }> }) {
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
  if ((await searchParams).baixar === "1" && access === "assinante") redirect("/api/overlay/download");
  // O restante de overlay.* fica no servidor. Só as mensagens do simulador vão para o navegador.
  const { demo } = (await getMessages()).overlay as { demo: Record<string, string> };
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
          <header aria-labelledby="overlay-title" className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Image src="/brand/formuladota-mark.png" width={26} height={26} alt="" className="shrink-0" />
                <p className={KICKER}>{t("eyebrow")}</p>
                <span className={cn(plate({ kind: "tag" }), "gap-1.5")}><Monitor size={13} aria-hidden="true" /> Windows · x64</span>
              </div>
              <h1 id="overlay-title" className="font-display-condensed text-[clamp(2.6rem,6vw,3.9rem)] leading-none uppercase text-text-display">
                FORMULADOTA <span className="text-gold">Overlay</span>
              </h1>
              <p className={SECTION_LEAD}>{t("summary")}</p>
            </div>
            <div className="space-y-1">
              {access === "assinante" ? (
                <a href="/api/overlay/download" className={cn(plate({ kind: "brand" }), WRAPPING_CTA)}>
                  <CtaWarp /><ArrowDownToLine size={17} aria-hidden="true" /><span>{t("downloadAction")}</span>
                </a>
              ) : access === "semAssinatura" ? (
                <Link href="/planos" className={cn(plate({ kind: "brand" }), WRAPPING_CTA)}>
                  <CtaWarp /><span>{t("plansAction")}</span><ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : (
                <form action={signInWithDiscordReturning} className="max-w-full">
                  <input type="hidden" name="next" value="/overlay?baixar=1" />
                  <button className={cn(plate({ kind: "brand" }), WRAPPING_CTA)} type="submit" aria-describedby="overlay-download-requirement">
                    <CtaWarp /><ArrowDownToLine size={17} aria-hidden="true" /><span>{t("downloadAction")}</span>
                  </button>
                </form>
              )}
              <p id="overlay-download-requirement" className={CAPTION}>{t("memberOnly")}</p>
            </div>
          </header>

          <div className="!mt-5 md:!mt-6"><OverlayDemo copy={demo} /></div>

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
            className="scroll-mt-6 space-y-3 p-5 sm:p-6">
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
