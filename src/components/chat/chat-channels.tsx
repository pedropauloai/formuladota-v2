"use client";
// Painéis de canal da chat bar (fiel ao cliente Dota 2, 2026-06-30). Estilo de
// linha "Nome: mensagem" (não bolha), como o chat do Dota, com a foto de quem escreve
// no começo de cada sequência (a lista e o campo moram em chat-lista.tsx). Três canais (o Global mora em chat-global.tsx):
//   - PartyChannelPanel  → party_messages (nomes vêm do roster do grupo)
//   - LobbyChannelPanel  → lobby_messages (nome já resolvido no fetch)
//   - DmChannelPanel     → dm_messages (conversa 1-1)

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  fetchPartyMessages,
  sendPartyMessage,
} from "@/actions/party";
import { sendLobbyMessage, fetchLobbyMessages } from "@/actions/lobby-chat";
import {
  openConversation,
  sendDirectMessage,
  markConversationRead,
} from "@/actions/messages";
import { usePartyMessages } from "@/lib/realtime/use-party-realtime";
import { useLobbyMessages } from "@/lib/realtime/use-lobby-realtime";
import { useDmMessages } from "@/lib/realtime/use-dm-realtime";
import { ALTURA_CORPO, Composer, MessageList, TEXTO_CHAT, type ChatLineData } from "./chat-lista";

// ---------------- Canal GRUPO ----------------
export function PartyChannelPanel({
  partyId,
  currentUserId,
}: {
  partyId: string;
  currentUserId: string;
}) {
  const t = useTranslations("chat");
  const [messages, setMessages] = useState<ChatLineData[]>([]);

  // Nome e foto do remetente vêm resolvidos do servidor (fetchPartyMessages): o payload
  // do realtime não traz identidade, então re-busca (baixo volume), igual ao canal Sala.
  const reload = () => fetchPartyMessages().then(setMessages);

  useEffect(() => {
    let active = true;
    void fetchPartyMessages().then((msgs) => {
      if (active) setMessages(msgs);
    });
    return () => {
      active = false;
    };
  }, [partyId]);

  usePartyMessages(partyId, () => void reload());

  return (
    <>
      <MessageList messages={messages} currentUserId={currentUserId} emptyHint={t("partyEmpty")} />
      <Composer
        placeholder={t("partyPlaceholder")}
        onSend={async (body) => ((await sendPartyMessage(body)).success ? null : t("sendError"))}
      />
    </>
  );
}

// ---------------- Canal SALA ----------------
export function LobbyChannelPanel({
  lobbyId,
  currentUserId,
}: {
  lobbyId: string;
  currentUserId: string;
}) {
  const t = useTranslations("chat");
  const [messages, setMessages] = useState<ChatLineData[]>([]);

  const reload = () => fetchLobbyMessages(lobbyId).then(setMessages);

  useEffect(() => {
    let active = true;
    void fetchLobbyMessages(lobbyId).then((msgs) => {
      if (active) setMessages(msgs);
    });
    return () => {
      active = false;
    };
  }, [lobbyId]);

  // Payload não traz nome nem foto: re-busca (baixo volume).
  useLobbyMessages(lobbyId, () => void reload());

  return (
    <>
      <MessageList messages={messages} currentUserId={currentUserId} emptyHint={t("lobbyEmpty")} />
      <Composer
        placeholder={t("lobbyPlaceholder")}
        onSend={async (body) => ((await sendLobbyMessage({ lobbyId, body })).success ? null : t("sendError"))}
      />
    </>
  );
}

// ---------------- Canal DM (1-1) ----------------
export function DmChannelPanel({
  otherUserId,
  otherName,
  otherAvatarUrl,
  currentUserId,
  currentUserAvatarUrl,
}: {
  otherUserId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  currentUserId: string;
  currentUserAvatarUrl: string | null;
}) {
  const t = useTranslations("chat");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatLineData[]>([]);
  // Aviso no lugar da conversa quando ela não abre (null = abriu ou ainda abrindo).
  const [openProblem, setOpenProblem] = useState<string | null>(null);

  const toLine = (m: { id: string; senderId: string; body: string; createdAt: string }): ChatLineData => ({
    id: m.id,
    senderId: m.senderId,
    senderName: m.senderId === currentUserId ? t("you") : otherName,
    senderAvatarUrl: m.senderId === currentUserId ? currentUserAvatarUrl : otherAvatarUrl,
    body: m.body,
    createdAt: m.createdAt,
  });

  useEffect(() => {
    let active = true;
    void openConversation(otherUserId).then((res) => {
      if (!active) return;
      if (res.success) {
        setConversationId(res.conversationId);
        setMessages(res.messages.map(toLine));
      } else {
        setOpenProblem(res.code === "not_friends" ? t("dmNotFriends") : t("dmError"));
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherUserId]);

  useDmMessages(conversationId, (m) => {
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, toLine(m)]));
    if (conversationId && m.senderId !== currentUserId) void markConversationRead(conversationId);
  });

  async function send(body: string): Promise<string | null> {
    if (!conversationId) return t("sendError");
    const res = await sendDirectMessage({ conversationId, body });
    if (!res.success) return res.code === "not_friends" ? t("dmNotFriends") : t("sendError");
    setMessages((prev) => (prev.some((x) => x.id === res.message.id) ? prev : [...prev, toLine(res.message)]));
    return null;
  }

  if (openProblem) {
    return (
      <div className={`flex ${ALTURA_CORPO} items-center justify-center px-4 text-center font-display ${TEXTO_CHAT} text-text-faded`}>
        {openProblem}
      </div>
    );
  }

  return (
    // "pronta" quando a conversa abriu no servidor (antes disso, mandar devolve o aviso de erro).
    <div data-chat-dm={conversationId ? "pronta" : "abrindo"}>
      <MessageList messages={messages} currentUserId={currentUserId} emptyHint={t("dmEmpty", { name: otherName })} />
      <Composer placeholder={t("dmPlaceholder", { name: otherName })} onSend={send} />
    </div>
  );
}
