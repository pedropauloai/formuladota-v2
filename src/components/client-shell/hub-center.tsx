"use client";

// Home do client: a liga, a revisão de partidas e a coleção.
// As chaves mudam o que é oferecido, não liberam acesso ao find nem ao relatório.

import { signInWithDiscordReturning } from "@/app/login/actions";
import { Link } from "@/i18n/navigation";
import { ArrowRight, ChartNoAxesCombined, Palette, Swords, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Embers, HexBadge, Panel, plate, textLink, v2Page } from "@/components/v2";
import { PAGINA_RELATORIO } from "@/lib/analise/retorno-relatorio";

export interface HubCenterProps {
  isVisitor: boolean;
  showRankedComPro: boolean;
  showLiga: boolean;
  showRelatorio: boolean;
  showLoja: boolean;
  showBattlepass: boolean;
}

// Fundo da capa: o vídeo são 24 MB da CDN da Valve, então só o computador toca. Celular e
// quem pediu menos movimento ficam com a imagem oficial do mesmo vídeo (170 KB); quem pediu
// economia de dados fica só com a camada escura. Decide depois da hidratação.
const MONTAGE_POSTER = "https://cdn.steamstatic.com/apps/dota2/videos/dota_react/homepage/dota_montage_02.jpg";
type Backdrop = "nada" | "imagem" | "video";

function useBackdrop(): Backdrop {
  const [backdrop, setBackdrop] = useState<Backdrop>("nada");
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia("(max-width: 767px)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const update = () => {
      if (connection?.saveData === true) setBackdrop("nada");
      else setBackdrop(reduceMotion.matches || phone.matches ? "imagem" : "video");
    };
    update();
    reduceMotion.addEventListener("change", update);
    phone.addEventListener("change", update);
    return () => {
      reduceMotion.removeEventListener("change", update);
      phone.removeEventListener("change", update);
    };
  }, []);
  return backdrop;
}

function Backdrop({ kind }: { kind: Backdrop }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {kind === "imagem" && <div className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url(${MONTAGE_POSTER})` }} />}
      {kind === "video" && (
        <video autoPlay muted loop playsInline preload="auto" poster={MONTAGE_POSTER} className="h-full w-full object-cover">
          <source src="https://cdn.steamstatic.com/apps/dota2/videos/dota_react/homepage/dota_montage_webm.webm" type="video/webm" />
          <source src="https://cdn.steamstatic.com/apps/dota2/videos/dota_react/homepage/dota_montage_02.mp4" type="video/mp4" />
        </video>
      )}
      <div className="absolute inset-0 bg-gradient-to-br from-bg-deep/90 via-bg-deep/85 to-bg-deep/92" />
      {/* Brasa da marca subindo do pé da tela, como o brilho atrás do logo da barra. */}
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(60%_70%_at_30%_100%,var(--color-brand-primary-glow),transparent_70%)]" />
    </div>
  );
}

type PortalId = "jogar" | "evoluir" | "personalizar";

interface Portal {
  id: PortalId;
  icon: LucideIcon;
  title: string;
  detail: string;
  description: string;
  href: string;
  action: string;
  signIn?: boolean;
}

function PortalAction({ portal, primary }: { portal: Portal; primary: boolean }) {
  const className = cn(
    primary ? cn(plate({ kind: "cta" }), "text-balance @max-[15rem]:px-2 @max-[15rem]:tracking-wide @max-[10rem]:text-sm") : textLink,
    "inline-flex min-h-11 max-w-full items-center gap-2 whitespace-normal text-start",
  );
  const label = (
    <>
      {portal.action}
      <ArrowRight size={14} aria-hidden="true" className="shrink-0 @max-[13rem]:hidden" />
    </>
  );
  // /colecao é protegida: o middleware devolve visitantes à capa. O OAuth
  // começa só no envio explícito, sem prefetch, mantendo o destino no retorno.
  if (portal.signIn) {
    return (
      <form action={signInWithDiscordReturning}>
        <input type="hidden" name="next" value={portal.href} />
        <button type="submit" className={className}>{label}</button>
      </form>
    );
  }
  return (
    <Link href={portal.href} className={className} data-home-primary={primary ? "" : undefined}>
      {label}
    </Link>
  );
}

function PortalCard({ portal, primary, featured }: { portal: Portal; primary: boolean; featured: boolean }) {
  const Icon = portal.icon;
  return (
    <li className="min-w-0">
      <Panel
        as="article"
        tone={featured ? "shine" : portal.id === "personalizar" ? "gold" : "neutral"}
        className="@container flex h-full min-w-0 flex-col gap-2 px-4 pt-4 pb-2 @min-[31rem]:@max-[36rem]:px-3"
        wrapperClassName="h-full"
        data-home-portal={portal.id}
      >
        <div className="flex min-w-0 items-center gap-3">
          <HexBadge size={42} className="shrink-0 @max-[13rem]:hidden">
            <Icon size={19} aria-hidden="true" className="text-gold-bright" />
          </HexBadge>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold tracking-wide text-text-muted">{portal.detail}</p>
            <h2 className="font-display-condensed text-[1.8rem] @max-[10rem]:text-[1.5rem] uppercase leading-none text-text-display [overflow-wrap:anywhere]">
              {portal.title}
            </h2>
          </div>
        </div>
        <p className="flex-1 font-body text-sm leading-snug text-text-body">
          {portal.description}
        </p>
        <div className={primary ? "mt-1 mb-2" : undefined}>
          <PortalAction portal={portal} primary={primary} />
        </div>
      </Panel>
    </li>
  );
}

function usePortals({ isVisitor, showLiga, showRelatorio }: Pick<HubCenterProps, "isVisitor" | "showLiga" | "showRelatorio">): Portal[] {
  const t = useTranslations("capa");
  const jogar: Portal = {
    id: "jogar",
    icon: Swords,
    title: t("playTitle"),
    detail: t(showLiga ? "playDetail" : "playPaused"),
    description: t(showLiga ? "playRulesBody" : "playPreviewBody"),
    href: "/liga",
    action: t(showLiga ? "playRules" : "playPreview"),
  };
  const evoluir: Portal = {
    id: "evoluir",
    icon: ChartNoAxesCombined,
    title: t("improveTitle"),
    detail: t(showRelatorio ? "reportDetail" : "metaDetail"),
    description: t(showRelatorio ? "reportBody" : "metaBody"),
    href: showRelatorio ? PAGINA_RELATORIO : "/meta",
    action: t(showRelatorio ? (isVisitor ? "reportTry" : "reportMatches") : "metaAction"),
  };
  const personalizar: Portal = {
    id: "personalizar",
    icon: Palette,
    title: t("styleTitle"),
    detail: t("styleDetail"),
    description: t("styleBody"),
    href: "/colecao",
    signIn: isVisitor,
    action: t(isVisitor ? "styleSignIn" : "styleAction"),
  };
  // A chave habilita o menu, não comprova que o bot esteja pronto. A porta da liga
  // só explica as regras. Não anuncia fila aberta, não inicia nem duplica a busca.
  return showLiga ? [jogar, evoluir, personalizar] : [evoluir, jogar, personalizar];
}

export function HubCenter({ isVisitor, showRankedComPro, showLiga, showRelatorio, showLoja, showBattlepass }: HubCenterProps) {
  const t = useTranslations("capa");
  const backdrop = useBackdrop();
  const portals = usePortals({ isVisitor, showLiga, showRelatorio });
  return (
    <>
      <Backdrop kind={backdrop} />
      <section
        className={cn(
          v2Page,
          "@container relative z-[1] mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-5 overflow-x-clip px-4 py-6 sm:px-6 hero:gap-7",
        )}
      >
        <Embers count={6} className="-z-10" />
        <header className="space-y-2 hero:space-y-3">
          <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-bright">
            {t("eyebrow")}
          </p>
          <h1 className="font-display-condensed text-[clamp(2.25rem,8cqi,5.5rem)] uppercase leading-[0.87] text-text-display [text-shadow:0_4px_24px_var(--color-bg-deep)]">
            {t("headlineLead")}{" "}
            <span className="block text-brand-text">
              {t("headlineEmphasis")}
            </span>
          </h1>
          <p className="max-w-2xl font-body text-base font-medium leading-snug text-text-body hero:text-lg">
            {t("subtitle")}
          </p>
        </header>

        <ul aria-label={t("portalsLabel")} className="grid gap-2.5 @min-[31rem]:grid-cols-3">
          {portals.map((portal, index) => (
            <PortalCard key={portal.id} portal={portal} featured={index === 0} primary={!showLiga && index === 0} />
          ))}
        </ul>

        <nav aria-label={t("linksLabel")} className="flex flex-wrap items-center gap-x-5 gap-y-0">
          {showBattlepass && (
            <Link href="/planos" className={cn(textLink, "min-h-11 text-gold-bright")}>
              {t("battlepassAction")}
            </Link>
          )}
          {showLoja && (
            <Link href="/fila" className={cn(textLink, "min-h-11")}>
              {t("ppaAction")}
            </Link>
          )}
          {showRankedComPro && !isVisitor && (
            <Link href="/ranked-com-pro" className={cn(textLink, "min-h-11")}>
              {t("proAction")}
            </Link>
          )}
          <Link href="/metodologia" className={cn(textLink, "min-h-11")}>
            {t("methodAction")}
          </Link>
        </nav>
      </section>
    </>
  );
}
