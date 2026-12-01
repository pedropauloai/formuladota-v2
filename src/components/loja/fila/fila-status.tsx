"use client";

// A faixa do alto da /fila, no lugar do título grande e do vídeo da live (pedido do PPA de 01/12/2026): o nome
// da página, como está a live (ao vivo com as partidas de hoje, a próxima live marcada ou a fila aberta) e o
// link para assistir. O admin vê também a prévia de comprador. Horário no fuso de Brasília.

import { useLocale, useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { LiveDot, plate, textLink } from "@/components/v2";
import { BrandGlyph } from "@/components/loja/brand-glyph";
import { OWNER } from "@/lib/loja/owner";
import type { PublicLive } from "@/lib/loja/fila/model";
import type { BuyerPreview } from "@/lib/loja/fila/previa-comprador";

const LOCALE_TAG: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es" };

function formatLiveWhen(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[locale] ?? "pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

function LiveChip({ live }: { live: PublicLive | null }) {
  const t = useTranslations("fila");
  const locale = useLocale();
  if (live?.status === "ao_vivo") {
    return (
      <span className={cn(plate({ kind: "tag", tone: "live" }), "gap-2")}>
        <LiveDot />
        {t("onAir")} · {t("statusMatchesToday", { count: live.matchesDone })}
      </span>
    );
  }
  if (live?.status === "marcada" && live.startsAt) {
    return <span className={plate({ kind: "tag", tone: "gold" })}>{t("nextLive", { when: formatLiveWhen(live.startsAt, locale) })}</span>;
  }
  return <span className={plate({ kind: "tag", tone: "neutral" })}>{live ? t("statusOpen") : t("closedText")}</span>;
}

/** Assistir: o vídeo do YouTube que o PPA escolheu ao abrir a live, ou o canal da Twitch. */
function WatchLink({ live }: { live: PublicLive }) {
  const t = useTranslations("fila");
  const youtube = live.youtubeVideoId;
  const href = youtube ? `https://www.youtube.com/watch?v=${youtube}` : `https://www.twitch.tv/${OWNER.twitchChannel}`;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(textLink, "gap-2")}>
      <BrandGlyph brand={youtube ? "youtube" : "twitch"} size={16} />
      {t("watchLive")}
      <ExternalLink size={13} aria-hidden="true" />
    </a>
  );
}

function PreviewLinks({ preview }: { preview: BuyerPreview | null }) {
  const t = useTranslations("fila");
  const link = (href: string, label: string, active: boolean) => (
    <a href={href} aria-current={active ? "page" : undefined} className={cn(plate({ kind: "ghost", small: true }), active && "ring-1 ring-gold")}>
      {label}
    </a>
  );
  if (!preview) return link("/fila?como=fila", t("previewOpen"), false);
  return (
    <span className="flex items-center gap-2">
      {link("/fila?como=fila", t("previewQueue"), preview === "fila")}
      {link("/fila?como=party", t("previewParty"), preview === "party")}
      {link("/fila", t("previewExit"), false)}
    </span>
  );
}

interface FilaStatusProps {
  live: PublicLive | null;
  /** Admin de verdade (fora do "ver como usuário comum"): mostra a prévia de comprador. */
  admin: boolean;
  preview: BuyerPreview | null;
}

export function FilaStatus({ live, admin, preview }: FilaStatusProps) {
  const t = useTranslations("fila");
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="font-display-condensed text-[2.4rem] uppercase leading-none text-text-display">{t("pageTitle")}</h1>
      <LiveChip live={live} />
      {preview && <span className={plate({ kind: "tag", tone: "gold" })}>{t("previewLabel")}</span>}
      <div className="ml-auto flex flex-wrap items-center gap-4">
        {live?.status === "ao_vivo" && <WatchLink live={live} />}
        {admin && <PreviewLinks preview={preview} />}
      </div>
    </header>
  );
}
