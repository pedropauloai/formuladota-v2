"use client";

// Canto inferior-direito: o menu Buscar Partida é a entrada da fila do site.
// Jogar com PPA continua como modalidade dentro do menu quando a Loja está aberta.
// O estado de uma fila PRO já iniciada mantém prioridade.

import { useState, useEffect } from "react";
import { Hourglass } from "lucide-react";
import type { ProLiveStatus } from "@/lib/queries/pros";
import type { MyQueueEntry } from "@/lib/queries/queue";
import type { PlayMenuState } from "@/lib/play-menu-preference";
import type { SmokeAsset } from "@/lib/cosmetics";
import { QueueStatusModal } from "@/components/landing/queue-status-modal";
import { useTranslations } from "next-intl";
import { ABRIR_MENU_JOGAR } from "./play-menu-evento";
import { PlayMenu } from "./play-menu";
import { ReadyCheckOverlay } from "@/components/queue/ready-check-overlay";
import { bottomCta } from "./bottom-cta";

interface Props {
  /** Visitante deslogado: o menu abre como vitrine, ações disparam login. */
  isVisitor: boolean;
  fichaBalance: number;
  fichaPackageId: string | null;
  prosOnline: ProLiveStatus[];
  myQueues: MyQueueEntry[];
  /** Estado do menu Jogar Dota (cookie) — persiste entre rotas. */
  initialPlayMenu: PlayMenuState;
  /** Está em grupo? A busca vira "em grupo" (todos entram na fila juntos). */
  inParty: boolean;
  /** Fumaça equipada (cosmético) — aplicada no card de busca e no ready-check. */
  smokeTheme?: SmokeAsset | null;
  /** Feature flag: mostra a modalidade "Ranked com PRO" no menu Jogar. */
  showRankedComPro: boolean;
  /** Flag fila_competitiva desligada: o menu Jogar avisa que a busca está pausada. */
  queuePaused: boolean;
  /** Flag salas_manuais desligada: criar e entrar em sala criada pelo jogador ficam pausados no menu Jogar. */
  roomsPaused: boolean;
  /** Flag loja: a party do PPA (fila da live) aparece como modalidade do menu Jogar. */
  showLoja: boolean;
  /** Live do PPA no ar: o botão Jogar Dota ganha o ponto vermelho de ao vivo. */
  liveOnAir: boolean;
  /** Uma página de compra já tem ação própria na posição do botão inferior. */
  hidePartyCta?: boolean;
}

export function DashboardBottomBar({
  isVisitor,
  myQueues,
  initialPlayMenu,
  inParty,
  smokeTheme = null,
  showRankedComPro,
  queuePaused,
  roomsPaused,
  showLoja,
  liveOnAir,
  hidePartyCta = false,
}: Props) {
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const inQueue = myQueues.length > 0;

  // O status do PRO tem precedência sobre o menu, inclusive pelo atalho da capa.
  useEffect(() => {
    if (!inQueue) return;
    const showStatus = () => setStatusModalOpen(true);
    window.addEventListener(ABRIR_MENU_JOGAR, showStatus);
    return () => window.removeEventListener(ABRIR_MENU_JOGAR, showStatus);
  }, [inQueue]);

  return (
    <>
      {/* Botão "Jogar Dota", pílula de busca e "Na fila" têm a MESMA largura (340px) e o
          MESMO respiro lateral (2.5rem) → ocupam o mesmo lugar, sem pulo (Pedro 2026-07-05).
          O respiro do fundo vem do container (padding-bottom). */}
      <div
        className="relative z-[var(--z-overlay)] flex h-20 shrink-0 items-end justify-end xl:h-24 2xl:h-28 pointer-events-none"
        style={{ paddingBottom: "1.25rem" }}
      >
        <Cta
          isVisitor={isVisitor}
          inQueue={inQueue}
          initialPlayMenu={initialPlayMenu}
          inParty={inParty}
          smokeTheme={smokeTheme}
          showRankedComPro={showRankedComPro}
          queuePaused={queuePaused}
          roomsPaused={roomsPaused}
          showLoja={showLoja}
          liveOnAir={liveOnAir}
          hidePartyCta={hidePartyCta}
          onStatusClick={() => setStatusModalOpen(true)}
        />
      </div>

      <QueueStatusModal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        myQueues={myQueues}
      />

      {/* Ready check (popup central "partida encontrada") — global pra logados. */}
      {!isVisitor && <ReadyCheckOverlay smokeTheme={smokeTheme} />}
    </>
  );
}

interface CtaProps {
  isVisitor: boolean;
  inQueue: boolean;
  initialPlayMenu: PlayMenuState;
  inParty: boolean;
  smokeTheme: SmokeAsset | null;
  showRankedComPro: boolean;
  queuePaused: boolean;
  roomsPaused: boolean;
  showLoja: boolean;
  liveOnAir: boolean;
  hidePartyCta: boolean;
  onStatusClick: () => void;
}

function Cta({
  isVisitor,
  inQueue,
  initialPlayMenu,
  inParty,
  smokeTheme,
  showRankedComPro,
  queuePaused,
  roomsPaused,
  showLoja,
  liveOnAir,
  hidePartyCta,
  onStatusClick,
}: CtaProps) {
  const t = useTranslations("shell");
  // Mesma largura (340px) e altura da pílula de busca + botão Jogar Dota → tudo
  // ocupa o mesmo lugar, sem pulo entre estados (Pedro 2026-07-05).
  const base =
    "pointer-events-auto group relative flex h-11 w-[268px] xl:w-[308px] 2xl:w-[328px] max-w-[calc(100vw-2rem)] items-center justify-center gap-3 overflow-hidden rounded-md border-2 font-display text-lg font-bold uppercase tracking-[0.25em] shadow-lg transition-[transform,box-shadow,border-color,background-color] duration-150 ease-out hover:scale-[1.02] active:scale-[0.98] xl:h-12 xl:text-xl";
  const shine = (
    <span
      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform [transition-duration:var(--motion-duration-hero)] group-hover:translate-x-full"
      aria-hidden="true"
    />
  );

  const cta = bottomCta({ inQueue, queuePaused, showLoja, hidePartyCta });

  // Em fila do PRO — abre o status da fila.
  if (cta === "na_fila") {
    return (
      <button
        type="button"
        onClick={onStatusClick}
        style={{ marginRight: "2.5rem" }}
        className={`${base} border-emerald-500 bg-gradient-to-b from-emerald-600 to-emerald-700 text-white shadow-emerald-500/40 hover:shadow-emerald-500/60`}
      >
        <Hourglass size={22} aria-hidden="true" />
        <span>{t("inQueue")}</span>
        {shine}
      </button>
    );
  }

  if (cta === "sem_cta") return null;

  // Usamos o drawer original, inclusive quando a fila está pausada. O próprio
  // menu impede iniciar uma busca nesse estado e mantém a party separada.
  return (
    <PlayMenu
      isVisitor={isVisitor}
      initial={initialPlayMenu}
      inParty={inParty}
      smokeTheme={smokeTheme}
      showRankedComPro={showRankedComPro}
      queuePaused={queuePaused}
      roomsPaused={roomsPaused}
      showLoja={showLoja}
      liveOnAir={liveOnAir}
    />
  );
}
