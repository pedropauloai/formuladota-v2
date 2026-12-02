"use client";
// ChatBar — chat estilo cliente Dota 2 (2026-06-30): barra RETRAÍDA no rodapé central; ao clicar, EXPANDE com ABAS.
// Abas: Global (a conversa de todo o site, chave chat_global, 02/12/2026), Grupo (party), Sala (lobby) e uma por conversa
// individual. Mais larga desde 02/12/2026, a pedido do PPA: no computador, o meio entre o mini perfil e o botão de
// jogar, até 640 px (860 px na tela de 1440 de altura); no celular, a largura da tela, com o botão no canto esquerdo.
// Visitante, com a chave ligada, vê só a Global, para ler. Abrir DM de qualquer lugar via evento global openChatWith.

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MessageCircle, Plus, ChevronDown } from "lucide-react";
import { PartyChannelPanel, LobbyChannelPanel, DmChannelPanel } from "./chat-channels";
import { TEXTO_CHAT } from "./chat-lista";
import { GlobalChannelPanel } from "./chat-global";
import { DmPicker, TabButton } from "./chat-bar-pecas";
import { useConversaGlobal } from "./use-conversa-global";
import { fetchDmInbox } from "@/actions/messages";
import { useDmInboxSignal } from "@/lib/realtime/use-dm-realtime";
import { usePartyMessages } from "@/lib/realtime/use-party-realtime";
import { useLobbyMessages } from "@/lib/realtime/use-lobby-realtime";
import { useSound } from "@/lib/sound/hooks";
import { useToast, type ToastAvatar } from "@/components/ui/toast";
import { OPEN_CHAT_EVENT, type OpenChatDetail } from "@/lib/chat/open-chat";
import { abaAtiva, montarAbas, naoLidasDoBotao, type Aba, type ConversaAberta } from "@/lib/chat-global/abas";
import type { DmInboxEntry } from "@/lib/queries/messages";
import type { PartyView } from "@/lib/queries/party";
import type { FriendListEntry } from "@/lib/queries/friends";

interface Props {
  /** null = visitante: só a Global, para ler. */
  currentUserId: string | null;
  /** Minha foto, nas minhas mensagens das conversas 1-1. */
  currentUserAvatar: string | null;
  party: PartyView | null;
  lobbyId: string | null;
  initialInbox: DmInboxEntry[];
  friends: FriendListEntry[];
  /** O tópico do Broadcast da conversa global, ou null com a chave chat_global desligada. */
  globalTopico: string | null;
  /** Admin fora da prévia: apaga e silencia no global. */
  isAdmin: boolean;
}

// No celular, a largura da tela; do computador em diante, o meio entre o mini perfil (esquerda, até 368 px) e o botão de
// jogar (direita, até 368 px), sem passar de 640 px; na tela de 1440 de altura, maior, como a página.
const LUGAR = [
  "pointer-events-none fixed z-[var(--z-overlay)] flex flex-col inset-x-2 bottom-2",
  "sm:inset-x-auto sm:bottom-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-[min(440px,calc(100vw-2rem))]",
  "lg:w-[clamp(360px,calc(100vw-728px),640px)] 2xl:w-[clamp(360px,calc(100vw-768px),640px)] tela1440:w-[860px]",
].join(" ");

export function ChatBar({ currentUserId, currentUserAvatar, party, lobbyId, initialInbox, friends, globalTopico, isAdmin }: Props) {
  const t = useTranslations("chat");
  const [expanded, setExpanded] = useState(false);
  const [openDms, setOpenDms] = useState<ConversaAberta[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [inbox, setInbox] = useState<DmInboxEntry[]>(initialInbox);
  const [pickerOpen, setPickerOpen] = useState(false);
  const play = useSound();
  const { toast } = useToast();

  const partyId = party?.partyId ?? null;
  const memberById = new Map((party?.members ?? []).map((m) => [m.userId, m] as const));
  const abas = montarAbas({ global: globalTopico !== null, party: !!partyId, lobby: !!lobbyId, dms: openDms });
  const validActive = abaAtiva(abas, activeTab);
  const totalUnread = naoLidasDoBotao(unread);

  // A Global marca a própria aba quando a pessoa está em outra (sem som nem aviso: o canal é de todo mundo).
  const vendoGlobal = useRef(false);
  useEffect(() => {
    vendoGlobal.current = expanded && validActive === "global";
  }, [expanded, validActive]);
  const marcarGlobal = useCallback(() => {
    if (!vendoGlobal.current) setUnread((u) => ({ ...u, global: (u.global ?? 0) + 1 }));
  }, []);
  const global = useConversaGlobal({ topico: globalTopico, aberto: expanded, eu: currentUserId, aoChegar: marcarGlobal });

  const activate = useCallback((tabId: string) => {
    setActiveTab(tabId);
    setExpanded(true);
    setUnread((u) => ({ ...u, [tabId]: 0 }));
    setPickerOpen(false);
  }, []);

  const openDm = useCallback(
    (d: OpenChatDetail) => {
      setOpenDms((prev) => (prev.some((x) => x.userId === d.userId) ? prev : [...prev, { userId: d.userId, name: d.name, avatar: d.avatar }]));
      activate(`dm:${d.userId}`);
    },
    [activate]
  );

  // Abrir DM via evento global (lista de amigos / hover card).
  useEffect(() => {
    function handler(e: Event) {
      openDm((e as CustomEvent<OpenChatDetail>).detail);
    }
    window.addEventListener(OPEN_CHAT_EVENT, handler);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, handler);
  }, [openDm]);

  // Mensagem nova (de outra pessoa) → badge + SOM + TOAST, só quando NÃO estou
  // vendo aquela aba (aberta + ativa). Atende o pedido de "notificação + áudio".
  const alertIncoming = (tabId: string, title: string, body?: string, avatar?: ToastAvatar) => {
    if (expanded && validActive === tabId) return;
    setUnread((u) => ({ ...u, [tabId]: (u[tabId] ?? 0) + 1 }));
    play("notification");
    toast({ type: "info", title, description: body, avatar });
  };

  usePartyMessages(partyId, (m) => {
    if (m.senderId === currentUserId) return;
    const member = memberById.get(m.senderId);
    alertIncoming("party", t("partyMsgTitle", { name: member?.name ?? t("someone") }), m.body, member ? { src: member.avatarUrl, name: member.name } : undefined);
  });
  useLobbyMessages(lobbyId, () => alertIncoming("lobby", t("newLobbyMsg")));
  useDmInboxSignal(currentUserId !== null, (senderId) => {
    void fetchDmInbox().then((data) => {
      setInbox(data);
      if (senderId === currentUserId) return;
      const conv = data.find((c) => c.otherUserId === senderId);
      // Abre a ABA da conversa com quem mandou (sem roubar foco / sem forçar expandir); a badge aparece nela.
      if (conv) {
        setOpenDms((prev) => (prev.some((d) => d.userId === senderId) ? prev : [...prev, { userId: senderId, name: conv.otherName, avatar: conv.otherAvatarUrl }]));
      }
      alertIncoming(`dm:${senderId}`, conv?.otherName ?? t("newMessage"), conv?.lastPreview ?? undefined, conv ? { src: conv.otherAvatarUrl, name: conv.otherName } : undefined);
    });
  });

  function toggleBar() {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    const first = validActive;
    if (first) setUnread((u) => ({ ...u, [first]: 0 }));
  }

  function closeDm(userId: string) {
    setOpenDms((prev) => prev.filter((d) => d.userId !== userId));
    if (activeTab === `dm:${userId}`) setActiveTab(null);
  }

  const rotulo = (a: Aba) => (a.tipo === "global" ? t("tabGlobal") : a.tipo === "party" ? t("tabParty") : a.tipo === "lobby" ? t("tabLobby") : (a.rotulo ?? ""));
  const visitante = currentUserId === null;
  const corpo = () => {
    if (pickerOpen || abas.length === 0) {
      return <DmPicker inbox={inbox} friends={friends} openUserIds={new Set(openDms.map((d) => d.userId))} onPick={openDm} />;
    }
    if (validActive === "global") return <GlobalChannelPanel {...global} eu={currentUserId} souAdmin={isAdmin} />;
    if (!currentUserId) return null;
    if (validActive === "party" && partyId) return <PartyChannelPanel partyId={partyId} currentUserId={currentUserId} />;
    if (validActive === "lobby" && lobbyId) return <LobbyChannelPanel lobbyId={lobbyId} currentUserId={currentUserId} />;
    const dm = validActive?.startsWith("dm:") ? openDms.find((d) => `dm:${d.userId}` === validActive) : undefined;
    if (dm) {
      return <DmChannelPanel otherUserId={dm.userId} otherName={dm.name} otherAvatarUrl={dm.avatar} currentUserId={currentUserId} currentUserAvatarUrl={currentUserAvatar} />;
    }
    return <p className={`px-4 py-10 text-center font-display ${TEXTO_CHAT} text-text-faded`}>{t("openConversationHint")}</p>;
  };

  return (
    <div className={LUGAR} data-chat-bar={expanded ? "aberto" : "fechado"}>
      {/* Painel expandido: cresce pra cima. No celular sobe acima do botão de jogar do rodapé (52 px, a 20 px do fim). */}
      {expanded && (
        <div data-chat-painel="" className="pointer-events-auto mb-10 overflow-hidden rounded-md border border-brand-primary/40 bg-bg-deep/95 shadow-2xl shadow-black/70 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150 sm:mb-2">
          <div className="flex items-center gap-1 border-b border-border-subtle bg-bg-elevated/50 px-1.5 py-1">
            <div className="flex flex-1 items-center gap-1 overflow-x-auto">
              {abas.length === 0 && <span className="px-2 py-1 font-display text-[12px] text-text-faded">{t("noConversations")}</span>}
              {abas.map((aba) => (
                <TabButton
                  key={aba.id}
                  aba={aba}
                  label={rotulo(aba)}
                  active={!pickerOpen && validActive === aba.id}
                  unread={unread[aba.id] ?? 0}
                  onClick={() => activate(aba.id)}
                  onClose={aba.fechavel ? () => closeDm(aba.id.slice(3)) : undefined}
                />
              ))}
            </div>
            {!visitante && (
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-label={t("newConversation")}
                data-chat-nova-conversa=""
                className={`shrink-0 rounded-sm p-1.5 transition-colors ${pickerOpen ? "text-brand-primary" : "text-text-faded hover:text-text-display"}`}
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={() => setExpanded(false)} aria-label={t("collapseChat")} className="shrink-0 rounded-sm p-1.5 text-text-faded transition-colors hover:text-text-display">
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>
          {corpo()}
        </div>
      )}

      {/* Barra retraída: no celular, só o ícone no canto esquerdo (o direito é do botão de jogar). */}
      <button
        type="button"
        onClick={toggleBar}
        aria-label={t("chat")}
        data-chat-abrir=""
        className={`pointer-events-auto flex items-center gap-2 self-start rounded-md border px-3 py-2 font-display text-[13px] font-semibold shadow-lg shadow-black/50 backdrop-blur-md transition-colors sm:self-center sm:px-4 tela1440:text-[15px] ${
          expanded
            ? "border-brand-primary bg-brand-primary/15 text-text-display"
            : "border-brand-primary/30 bg-bg-deep/90 text-text-muted hover:border-brand-primary/60 hover:text-text-display"
        }`}
      >
        <MessageCircle size={16} aria-hidden="true" />
        <span className="hidden uppercase tracking-wide sm:inline">{t("chat")}</span>
        {totalUnread > 0 && !expanded && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 font-display text-[11px] font-bold tabular-nums text-text-display">
            {totalUnread > 9 ? "9+" : totalUnread}
          </span>
        )}
      </button>
    </div>
  );
}
