"use client";
// A lista de mensagens e o campo de escrever, iguais em todas as abas do chat de baixo (Global, Grupo, Sala e conversa
// individual): linha "Nome: mensagem" (não bolha), como no chat do Dota, com a foto de quem escreve no começo de cada
// sequência, e a altura e o tamanho do texto de cada tela.

import { Fragment, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { UserHoverCard } from "@/components/profile/user-hover-card";

export interface ChatLineData {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl: string | null;
  body: string;
  createdAt: string;
}

// Mensagens da mesma pessoa em até 5 minutos formam uma sequência, aberta pela foto e pelo nome.
const SEQUENCE_MS = 5 * 60_000;

// Altura da lista e do corpo inteiro (lista e campo), iguais em todas as abas: no celular, quase meia tela; na tela de
// 1440 de altura, maior, como a página.
export const ALTURA_LISTA = "h-[45dvh] sm:h-[300px] tela1440:h-[440px]";
export const ALTURA_CORPO = "h-[calc(45dvh+3rem)] sm:h-[348px] tela1440:h-[496px]";
export const ALTURA_CORPO_MAX = "max-h-[calc(45dvh+3rem)] sm:max-h-[348px] tela1440:max-h-[496px]";
export const TEXTO_CHAT = "text-[13px] tela1440:text-[16px]";

function startsSequence(messages: ChatLineData[], i: number): boolean {
  const prev = messages[i - 1];
  const cur = messages[i];
  if (!prev || !cur) return true;
  return prev.senderId !== cur.senderId || Date.parse(cur.createdAt) - Date.parse(prev.createdAt) > SEQUENCE_MS;
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

// Lista de mensagens estilo Dota (linhas "Nome: msg  hora"), com a foto de quem escreve. O Global acrescenta os botões
// do mouse no fim da linha (acoes) e o menu do botão direito em volta dela (envolver).
export function MessageList({
  messages,
  currentUserId,
  emptyHint,
  acoes,
  envolver,
}: {
  messages: ChatLineData[];
  currentUserId: string | null;
  emptyHint: string;
  acoes?: (m: ChatLineData) => ReactNode;
  envolver?: (m: ChatLineData, linha: ReactNode) => ReactNode;
}) {
  const t = useTranslations("chat");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [messages]);

  return (
    <div ref={ref} className={`${ALTURA_LISTA} overflow-y-auto px-3 py-2`}>
      {messages.length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <p className={`text-center font-display ${TEXTO_CHAT} text-text-faded`}>{emptyHint}</p>
        </div>
      ) : (
        // Ancorado no rodapé: com poucas mensagens elas ficam embaixo (preenchem
        // de baixo pra cima); a mais nova sempre embaixo.
        <div className="flex min-h-full flex-col justify-end">
          {messages.map((m, i) => {
            const mine = m.senderId === currentUserId;
            const name = mine ? t("you") : m.senderName;
            const start = startsSequence(messages, i);
            const linha = (
              <div key={m.id} data-chat-linha={m.id} className={`group flex gap-2 rounded-sm ${start && i > 0 ? "mt-2" : "mt-0.5"} ${acoes ? "hover:bg-white/[0.03]" : ""}`}>
                <span className="w-5 shrink-0 pt-px tela1440:w-6">
                  {start && (
                    <UserHoverCard userId={m.senderId} className="block">
                      <UserAvatar src={m.senderAvatarUrl ?? undefined} alt={name} fallback={name.slice(0, 2).toUpperCase()} size="xs" className="size-5 rounded-sm tela1440:size-6" />
                    </UserHoverCard>
                  )}
                </span>
                <p className={`min-w-0 flex-1 font-sans ${TEXTO_CHAT} leading-snug break-words`}>
                  {start && (
                    <>
                      <span className={`font-display font-semibold ${mine ? "text-brand-primary" : "text-text-display"}`}>
                        <UserHoverCard userId={m.senderId} className="hover:underline">
                          {name}
                        </UserHoverCard>
                        :
                      </span>{" "}
                    </>
                  )}
                  <span className="text-text-body">{m.body}</span>{" "}
                  <span className="text-[10px] text-text-faded tabular-nums tela1440:text-[12px]">{timeLabel(m.createdAt)}</span>
                </p>
                {acoes?.(m)}
              </div>
            );
            return envolver ? <Fragment key={m.id}>{envolver(m, linha)}</Fragment> : linha;
          })}
        </div>
      )}
    </div>
  );
}

// onSend devolve o aviso a mostrar quando a mensagem não saiu (null = enviada).
export function Composer({
  onSend,
  placeholder,
  maxLength = 2000,
}: {
  onSend: (body: string) => Promise<string | null>;
  placeholder: string;
  maxLength?: number;
}) {
  const t = useTranslations("chat");
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function submit() {
    const body = draft.trim();
    if (!body || pending) return;
    setDraft("");
    setProblem(null);
    startTransition(async () => {
      const result = await onSend(body);
      if (!result) return;
      // Devolve o texto ao campo para a pessoa não perder o que escreveu.
      setDraft((current) => current || body);
      setProblem(result);
    });
  }
  return (
    <div className="border-t border-border-subtle">
      {problem && (
        <p role="alert" data-chat-aviso="" className="px-2.5 pt-1.5 font-display text-[12px] text-error tela1440:text-[14px]">
          {problem}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-2 p-2"
      >
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={placeholder}
        data-chat-campo=""
        className={`flex-1 min-w-0 rounded border border-border-subtle bg-bg-base px-2.5 py-1.5 font-sans ${TEXTO_CHAT} text-text-body placeholder:text-text-faded focus:border-brand-primary/60 focus:outline-none`}
      />
      <button
        type="submit"
        disabled={!draft.trim()}
        aria-label={t("send")}
        data-chat-enviar=""
        className="rounded border border-brand-primary bg-brand-primary/15 p-1.5 text-brand-primary hover:bg-brand-primary/25 transition-colors disabled:opacity-40"
      >
        <Send size={15} aria-hidden="true" />
      </button>
      </form>
    </div>
  );
}
