// O bloco de download da /overlay: três estados, decididos no servidor.
// Assinante: botão verde que aponta para /api/overlay/download (a rota redireciona para o
// link assinado de 60 s — a página nunca vê a URL do Storage). Sem assinar: paywall com o
// CTA para /planos. Visitante: entrar com o Discord e voltar para cá (next=/overlay).

import { getTranslations } from "next-intl/server";
import { Crown, Download, LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { lift, panel, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { CARD_TITLE, SECTION_LEAD } from "@/components/battlepass/layout";
import { OVERLAY_FILENAME, OVERLAY_SHA256, OVERLAY_VERSION, overlaySizeLabel } from "@/lib/overlay/constants";
import type { EstadoOverlay } from "@/lib/overlay/acesso";

const CTA_TEXT = "font-display text-sm font-bold uppercase tracking-[0.12em]";

export async function DownloadCard({ estado }: { estado: EstadoOverlay }) {
  const t = await getTranslations("overlay");
  if (estado === "assinante") {
    return (
      <section aria-labelledby="overlay-baixar" className={cn(lift("gold"))}>
        <div className={cn(panel("gold"), "space-y-4 p-6 md:p-8")}>
          <h2 id="overlay-baixar" className={CARD_TITLE}>
            {t("downloadTitle")}
          </h2>
          <p className={SECTION_LEAD}>{t("downloadText")}</p>
          <a href="/api/overlay/download" className={cn(plate({ kind: "cta", large: true }), CTA_TEXT)}>
            <Download size={16} aria-hidden="true" />
            <span>{t("downloadButton")}</span>
          </a>
          <dl className="space-y-1 font-body text-sm text-text-body">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-text-faded">{t("downloadVersion", { version: OVERLAY_VERSION })}</dt>
              <dd aria-hidden="true">·</dd>
              <dd>{t("downloadSize", { size: overlaySizeLabel() })}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dd className="break-all font-mono text-xs">{t("downloadSha", { sha: OVERLAY_SHA256 })}</dd>
            </div>
          </dl>
          <p className="font-body text-xs leading-snug text-text-faded">{t("downloadShaNote")}</p>
          <p className="font-body text-xs leading-snug text-text-faded">{OVERLAY_FILENAME}</p>
        </div>
      </section>
    );
  }
  if (estado === "semAssinatura") {
    return (
      <section aria-labelledby="overlay-paywall" className={cn(lift("gold"))}>
        <div className={cn(panel("gold"), "space-y-4 p-6 md:p-8")}>
          <h2 id="overlay-paywall" className={CARD_TITLE}>
            <Crown size={22} className="mr-2 inline text-gold" aria-hidden="true" />
            {t("paywallTitle")}
          </h2>
          <p className={SECTION_LEAD}>{t("paywallText")}</p>
          <Link href="/planos" className={cn(plate({ kind: "cta", large: true }), CTA_TEXT)}>
            <Crown size={16} aria-hidden="true" />
            <span>{t("paywallCta")}</span>
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section aria-labelledby="overlay-entrar" className={cn(lift("dark"))}>
      <div className={cn(panel("neutral"), "space-y-4 p-6 md:p-8")}>
        <h2 id="overlay-entrar" className={CARD_TITLE}>
          {t("loginTitle")}
        </h2>
        <p className={SECTION_LEAD}>{t("loginText")}</p>
        <form action={signInWithDiscordReturning}>
          <input type="hidden" name="next" value="/overlay" />
          <button type="submit" className={cn(plate({ kind: "cta", large: true }), CTA_TEXT)}>
            <LogIn size={16} aria-hidden="true" />
            <span>{t("loginCta")}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
