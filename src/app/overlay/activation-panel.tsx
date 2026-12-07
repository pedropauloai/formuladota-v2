import { KeyRound, LogIn, ShieldCheck } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { Panel, plate } from "@/components/v2";
import { CAPTION, CARD_TITLE } from "@/components/battlepass/layout";
import { OVERLAY_ACTIVATION_ANCHOR, overlayAccessDays, type OverlayActivationResult } from "@/lib/overlay/activation-view";
import { cn } from "@/lib/utils";

export async function ActivationPanel({ loggedIn, active, accessUnknown, end, now, result }: {
  loggedIn: boolean;
  active: boolean;
  accessUnknown: boolean;
  end: number | null;
  now: number;
  result: OverlayActivationResult | null;
}) {
  const t = await getTranslations("overlay.activation");
  const fmt = await getFormatter();
  const days = active ? overlayAccessDays(end, now) : null;
  const date = days !== null && end !== null ? fmt.dateTime(new Date(end), {
    dateStyle: "medium", timeStyle: "short", timeZone: "America/Sao_Paulo",
  }) : null;
  const message = loggedIn && result ? t(result) : null;

  return <Panel as="section" id="ativar" aria-labelledby="overlay-activate-title" tone="gold"
    wrapperClassName="mx-auto mt-3 w-full max-w-2xl"
    className="min-w-0 scroll-mt-4 space-y-3 p-3.5 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 id="overlay-activate-title" className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <KeyRound size={18} className="shrink-0 text-gold" aria-hidden="true" /> {t("title")}
        </h2>
        <p className={cn(CAPTION, "mt-1")}>{t("hint")}</p>
      </div>
      {loggedIn && <div className="min-w-0">
        <p className={cn(plate({ kind: "tag", tone: active ? "gold" : "neutral" }), "whitespace-normal")}>
          {accessUnknown ? t("unknown") : days !== null ? t("days", { count: days }) : active ? t("active") : t("inactive")}
        </p>
        {date && <p className={cn(CAPTION, "mt-1")}>{t("until", { date })}</p>}
      </div>}
    </div>
    {message && <p role={result === "pronto" ? "status" : "alert"}
      className={cn("flex items-start gap-2 rounded-sm border border-border-subtle p-2 font-body text-sm",
        result === "pronto" ? "text-success" : "text-text-body")}>
      {result === "pronto" && <ShieldCheck className="mt-0.5 shrink-0" size={16} aria-hidden="true" />}{message}
    </p>}
    {!loggedIn ? <form action={signInWithDiscordReturning}>
      <input type="hidden" name="next" value={OVERLAY_ACTIVATION_ANCHOR} />
      <button type="submit" className={cn(plate({ kind: "ghost" }), "min-h-10 whitespace-normal")}>
        <LogIn size={15} aria-hidden="true" /> {t("login")}
      </button>
    </form> : active && result !== "pronto" ? (
      <form method="post" action="/api/overlay/license/approve" autoComplete="off" className="grid min-w-0 gap-2.5">
        <label className="grid max-w-xs gap-1 font-body text-sm text-text-body">
          {t("code")}
          <input required name="codigo" type="text" maxLength={16} placeholder="3K7MX-8R4QZ" autoCapitalize="characters" spellCheck={false}
            className="min-h-11 w-full rounded-sm border border-border-subtle bg-bg-deep px-3 font-mono uppercase tracking-wider text-text-display placeholder:text-text-muted focus-visible:border-gold focus-visible:outline-2 focus-visible:outline-gold" />
        </label>
        <label className="flex min-h-10 cursor-pointer items-start gap-2 py-1.5 font-body text-sm text-text-body">
          <input type="checkbox" required name="confirmar" value="sim" className="mt-1 size-4 shrink-0 accent-gold" />
          <span>{t("confirm")}</span>
        </label>
        <button type="submit" className={cn(plate({ kind: "cta" }), "min-h-11 max-w-full justify-self-start whitespace-normal text-left")}>
          {t("authorize")}
        </button>
      </form>
    ) : null}
  </Panel>;
}
