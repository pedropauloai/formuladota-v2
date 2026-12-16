"use client";

// Home do client: a liga, a revisão de partidas e a coleção.
// As chaves mudam o que é oferecido, não liberam acesso ao find nem ao relatório.

import { signInWithDiscordReturning } from "@/app/login/actions";
import { Link } from "@/i18n/navigation";
import { ArrowRight, ChartNoAxesCombined, Crown, Palette, Swords, Timer, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Embers, lift, panel, Panel, textLink, v2Page } from "@/components/v2";
import { abrirMenuJogar } from "./play-menu-evento";
import styles from "./hub-center.module.css";
import { PAGINA_RELATORIO } from "@/lib/analise/retorno-relatorio";

export interface HubCenterProps {
  isVisitor: boolean;
  showRankedComPro: boolean;
  showLiga: boolean;
  showRelatorio: boolean;
  showBattlepass: boolean;
  mobileHistory?: ReactNode;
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
  href?: string;
  action: string;
  signIn?: boolean;
}

function PortalAction({ portal }: { portal: Portal }) {
  const className = cn(
    textLink,
    "inline-flex min-h-11 max-w-full items-center gap-1.5 whitespace-normal text-start leading-tight tracking-wide text-text-display",
  );
  const label = (
    <>
      {portal.action}
      <ArrowRight size={14} aria-hidden="true" className="shrink-0 @min-[31rem]:@max-[36rem]:hidden" />
    </>
  );
  if (!portal.href) {
    return (
      <button type="button" aria-haspopup="dialog" onClick={abrirMenuJogar} className={className}>
        {label}
      </button>
    );
  }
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
    <Link href={portal.href} className={className}>
      {label}
    </Link>
  );
}

function PortalCard({ portal }: { portal: Portal }) {
  const Icon = portal.icon;
  return (
    <li className="min-w-0">
      <Panel
        as="article"
        tone={portal.id === "jogar" ? "shine" : "neutral"}
        className={cn(styles.portal, styles[portal.id], "flex h-full min-w-0 flex-col")}
        wrapperClassName="h-full"
        data-home-portal={portal.id}
      >
        <div aria-hidden="true" className={styles.art} />
        <div className={styles.copy}>
          <p className="flex items-center gap-1.5 font-body text-sm font-semibold leading-tight text-gold-bright">
            <Icon size={15} aria-hidden="true" className="shrink-0" />
            {portal.detail}
          </p>
          <h2 className="mt-1 font-display-condensed text-[clamp(1.65rem,4cqi,2.25rem)] uppercase leading-none text-text-display">
            {portal.title}
          </h2>
          <p className="mt-1.5 flex-1 font-body text-[0.9375rem] leading-snug text-text-body">
            {portal.description}
          </p>
          <div className="mt-2 border-t border-border-subtle">
            <PortalAction portal={portal} />
          </div>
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
    action: t("playMenu"),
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
  return [jogar, evoluir, personalizar];
}

function HomeHeadline({ title, slogan }: { title: string; slogan: string }) {
  const hasWordmark = useLocale() === "pt";
  const [loaded, setLoaded] = useState(false);
  // A imagem pode terminar de carregar antes da hidratação.
  const imageRef = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <header className="space-y-2 hero:space-y-3">
      <h1 className={styles.headline} data-wordmark-ready={hasWordmark && loaded}>
        <span className={styles.headlineText}>{title}</span>
        {hasWordmark && (
          <picture className={styles.wordmark}>
            <source
              type="image/webp"
              srcSet="/brand/dota-com-compromisso-600.webp 600w, /brand/dota-com-compromisso-1200.webp 1200w"
              sizes="(min-width: 1536px) min(880px, calc(100vw - 808px)), (min-width: 1280px) calc(100vw - 768px), (min-width: 1024px) calc(100vw - 688px), (min-width: 640px) min(880px, calc(100vw - 48px)), calc(100vw - 32px)"
            />
            {/* Variantes locais, sem transformação de imagem no Worker. */}
            <img
              ref={imageRef}
              src="/brand/dota-com-compromisso-600.png"
              width={600}
              height={54}
              alt=""
              fetchPriority="high"
              decoding="async"
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(false)}
            />
          </picture>
        )}
      </h1>
      <p className={styles.slogan}>{slogan}</p>
    </header>
  );
}

function HomeMini({ kind, title, detail }: {
  kind: "battlepass" | "methodology";
  title: string;
  detail: string;
}) {
  const isPass = kind === "battlepass";
  const Icon = isPass ? Crown : Timer;
  return (
    <Link
      href={isPass ? "/planos" : "/metodologia"}
      prefetch={false}
      className={cn(panel(isPass ? "gold" : "neutral"), lift(), styles.mini, styles[kind])}
      data-home-mini={kind}
    >
      <Icon size={20} aria-hidden="true" className={styles.miniIcon} />
      <span className={styles.miniCopy}>
        <strong className={styles.miniTitle}>{title}</strong>
        <span className={styles.miniDetail}>{detail}</span>
      </span>
      <ArrowRight size={15} aria-hidden="true" className={styles.miniArrow} />
    </Link>
  );
}

export function HubCenter({ isVisitor, showRankedComPro, showLiga, showRelatorio, showBattlepass, mobileHistory }: HubCenterProps) {
  const t = useTranslations("capa");
  const backdrop = useBackdrop();
  const portals = usePortals({ isVisitor, showLiga, showRelatorio });
  return (
    <>
      <Backdrop kind={backdrop} />
      <section
        className={cn(
          v2Page,
          "@container relative z-[1] mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-3 px-4 py-3 sm:px-6 xl:gap-5 xl:py-5 hero:gap-7",
        )}
      >
        <Embers count={6} className="-z-10" />
        <HomeHeadline title={t("headline")} slogan={t("subtitle")} />

        <ul aria-label={t("portalsLabel")} className="grid gap-3 @min-[31rem]:grid-cols-3">
          {portals.map((portal) => (
            <PortalCard key={portal.id} portal={portal} />
          ))}
        </ul>

        <nav aria-label={t("linksLabel")} className="space-y-1.5">
          <div className={styles.miniGrid}>
            {showBattlepass && <HomeMini kind="battlepass" title={t("battlepassAction")} detail={t("battlepassDetail")} />}
            <HomeMini kind="methodology" title={t("methodAction")} detail={t("methodDetail")} />
          </div>
          <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-0", (!showRankedComPro || isVisitor) && "lg:hidden")}>
            {/* No celular a coluna direita dá lugar a estes atalhos. */}
            {!mobileHistory && (
              <Link href="/partidas" className={cn(textLink, "min-h-11 lg:hidden")}>
                {t("historyAction")}
              </Link>
            )}
            <Link href="/ranking" className={cn(textLink, "min-h-11 lg:hidden")}>
              {t("rankAction")}
            </Link>
            {showRankedComPro && !isVisitor && (
              <Link href="/ranked-com-pro" className={cn(textLink, "min-h-11")}>
                {t("proAction")}
              </Link>
            )}
          </div>
        </nav>
        {mobileHistory && <div className="min-w-0 lg:hidden">{mobileHistory}</div>}
      </section>
    </>
  );
}
