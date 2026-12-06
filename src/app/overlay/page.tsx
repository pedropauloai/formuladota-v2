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
import styles from "./overlay.module.css";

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
    <ClientShell currentRoute="/overlay">
      <div className={styles.page}>
        <div className={styles.wrap}>
          <div className={styles.masthead}>
            <span className={styles.brand}>
              <Image src="/brand/formuladota-mark.png" width={30} height={30} alt="" />
              FORMULADOTA <b>OVERLAY</b>
            </span>
            <span className={styles.platform}><Monitor size={15} aria-hidden="true" /> Windows · x64</span>
          </div>

          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}>{t("eyebrow")}</p>
              <h1>{t("titleOne")} <em>{t("titleTwo")}</em></h1>
              <p className={styles.lead}>{t("summary")}</p>
              <div className={styles.actions}>
                <a className={styles.primary} href="/overlay/preview.html"><Play size={17} aria-hidden="true" /> {t("previewAction")}</a>
                <a className={styles.secondary} href="#acesso-overlay">{t("downloadAction")} <ArrowDown size={16} aria-hidden="true" /></a>
              </div>
              <p className={styles.heroMeta}>{t("heroMeta")}</p>
            </div>
            <figure className={styles.figure}>
              <div className={styles.scene}>
                <Image src="/overlay/match-backdrop.webp" className={styles.sceneImage} alt="" fill priority sizes="(min-width: 1240px) 720px, (min-width: 950px) 63vw, 100vw" />
                <div className={styles.sceneShade} aria-hidden="true" />
                <div className={styles.frameTools} aria-hidden="true"><i /><i /><i /><span>FORMULADOTA / OVERLAY</span></div>
                <div className={styles.hudTop} aria-hidden="true">
                  <div className={styles.hudTime}><span>11</span><strong>13:46</strong><span>08</span></div>
                </div>
                <div className={styles.hudAlerts} aria-hidden="true">
                  <div className={styles.hudAlert}>
                    <Clock3 size={19} />
                    <div><span>{t("objective")}</span><b>{t("powerRune")}</b></div>
                    <strong>00:14</strong>
                  </div>
                </div>
                <div className={styles.hudStrip} aria-hidden="true">
                  <div className={styles.stripHeader}><Crosshair size={14} /> {t("enemy")}</div>
                  {[["Axe", "00:38"], ["Lion", "00:22"], ["Puck", "00:09"]].map(([name, timing]) => (
                    <div className={styles.stripRow} key={name}><span>{name}</span><b>{timing}</b></div>
                  ))}
                </div>
                <div className={styles.sceneFoot} aria-hidden="true"><span><i /> {t("simLabel")}</span><span>16:9</span></div>
              </div>
              <figcaption>{t("sceneCaption")}</figcaption>
            </figure>
          </header>

          <section aria-labelledby="overlay-tools" className={styles.features}>
            <div className={styles.sectionIntro}>
              <p className={styles.kicker}>{t("toolsKicker")}</p>
              <h2 id="overlay-tools">{t("toolsTitle")}</h2>
            </div>
            <div className={styles.featureGrid}>
              {features.map(({ id, icon: Icon, code, label, name, desc }, i) => (
                <article key={id} className={styles.feature}>
                  <div className={styles.featureTop}><span>0{i + 1} /</span><Icon size={22} aria-hidden="true" /></div>
                  <h3>{name}</h3>
                  <p>{desc}</p>
                  <div className={styles.readout} aria-hidden="true"><span>{label}</span><b>{code}</b></div>
                </article>
              ))}
            </div>
          </section>

          <section id="acesso-overlay" aria-labelledby="overlay-access-title" className={styles.access}>
            <div className={styles.accessSignal} aria-hidden="true"><LockKeyhole size={28} /></div>
            <div className={styles.accessCopy}>
              <p className={styles.kicker}>{t("accessKicker")}</p>
              <h2 id="overlay-access-title">{accessCopy.head}</h2>
              <p>{accessCopy.text}</p>
              {access === "assinante" && (
                <details className={styles.integrity}>
                  <summary>{t("integrity", { version: OVERLAY_VERSION, size: overlaySizeLabel() })} <ChevronDown size={14} aria-hidden="true" /></summary>
                  <code>SHA-256: {OVERLAY_SHA256}</code>
                </details>
              )}
            </div>
            <div className={styles.accessAction}>
              {access === "assinante" ? (
                <a href="/api/overlay/download" className={styles.primary}><ArrowDownToLine size={18} aria-hidden="true" /> {t("downloadAction")}</a>
              ) : access === "semAssinatura" ? (
                <Link href="/planos" className={styles.primary}>{t("plansAction")} <ArrowRight size={17} aria-hidden="true" /></Link>
              ) : (
                <form action={signInWithDiscordReturning}>
                  <input type="hidden" name="next" value="/overlay" />
                  <button className={styles.primary} type="submit">{t("loginAction")} <ArrowRight size={17} aria-hidden="true" /></button>
                </form>
              )}
              <span><ShieldCheck size={14} aria-hidden="true" /> {t("memberOnly")}</span>
            </div>
          </section>

          <div className={styles.lower}>
            <section aria-labelledby="overlay-setup">
              <p className={styles.kicker}>Windows 10 / 11 · 64 bits</p>
              <h2 id="overlay-setup">{t("setupTitle")}</h2>
              <ol className={styles.steps}>
                <li><span>01</span><div><strong>{t("setupOneTitle")}</strong><p>{t("setupOneText")}</p></div></li>
                <li><span>02</span><div><strong>{t("setupTwoTitle")}</strong><p>{t("setupTwoText")} <code>-gamestateintegration</code></p></div></li>
                <li><span>03</span><div><strong>{t("setupThreeTitle")}</strong><p>{t("setupThreeText")}</p></div></li>
              </ol>
            </section>
            <section aria-labelledby="overlay-faq">
              <p className={styles.kicker}><CircleHelp size={13} aria-hidden="true" /> FAQ</p>
              <h2 id="overlay-faq">{t("faqTitle")}</h2>
              <div className={styles.faq}>
                <details><summary>{t("faqDemoQuestion")} <ChevronDown size={18} aria-hidden="true" /></summary><p>{t("faqDemoAnswer")}</p></details>
                <details><summary>{t("faqGsiQuestion")} <ChevronDown size={18} aria-hidden="true" /></summary><p>{t("faqGsiAnswer")}</p></details>
                <details><summary>{t("faqBetaQuestion")} <ChevronDown size={18} aria-hidden="true" /></summary><p>{t("faqBetaAnswer")}</p></details>
              </div>
            </section>
          </div>
        </div>
      </div>
    </ClientShell>
  );
}
