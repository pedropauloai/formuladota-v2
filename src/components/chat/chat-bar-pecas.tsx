"use client";
// Peças da ChatBar: o botão de cada aba (com a marca de não lida) e a escolha de uma conversa nova (recentes e amigos).

import { useTranslations } from "next-intl";
import { Globe, Home, MessageCircle, Users, X } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import type { OpenChatDetail } from "@/lib/chat/open-chat";
import type { Aba } from "@/lib/chat-global/abas";
import type { DmInboxEntry } from "@/lib/queries/messages";
import type { FriendListEntry } from "@/lib/queries/friends";
import { ALTURA_CORPO_MAX, TEXTO_CHAT } from "./chat-lista";

const ICONE = { global: Globe, party: Users, lobby: Home, dm: MessageCircle } as const;

export function TabButton({
  aba,
  label,
  active,
  unread,
  onClick,
  onClose,
}: {
  aba: Aba;
  label: string;
  active: boolean;
  unread: number;
  onClick: () => void;
  onClose?: () => void;
}) {
  const t = useTranslations("chat");
  const Icone = ICONE[aba.tipo];
  return (
    <span
      data-chat-aba={aba.id}
      data-chat-aba-ativa={active ? "sim" : "nao"}
      className={`flex shrink-0 items-center gap-1 rounded-sm border px-2 py-1 font-display text-[12px] font-semibold transition-colors tela1440:text-[14px] ${
        active ? "border-brand-primary bg-brand-primary/15 text-text-display" : "border-transparent text-text-muted hover:text-text-body"
      }`}
    >
      <button type="button" onClick={onClick} className="flex max-w-[140px] items-center gap-1">
        {aba.tipo === "dm" ? (
          <UserAvatar src={aba.avatar ?? undefined} alt="" fallback={label.slice(0, 2).toUpperCase()} size="xs" className="size-4 rounded-sm" />
        ) : (
          <Icone size={13} aria-hidden="true" />
        )}
        <span className="truncate">{label}</span>
      </button>
      {unread > 0 && (
        <span data-chat-nao-lidas={unread} className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-primary px-1 text-[10px] font-bold tabular-nums text-text-display">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t("closeTab", { label })} className="text-text-faded hover:text-error">
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

export function DmPicker({
  inbox,
  friends,
  openUserIds,
  onPick,
}: {
  inbox: DmInboxEntry[];
  friends: FriendListEntry[];
  openUserIds: Set<string>;
  onPick: (d: OpenChatDetail) => void;
}) {
  const t = useTranslations("chat");
  // Conversas recentes + amigos (sem duplicar quem já está aberto).
  const recentIds = new Set(inbox.map((c) => c.otherUserId));
  const extraFriends = friends.filter((f) => !recentIds.has(f.friendUserId));

  return (
    <div className={`${ALTURA_CORPO_MAX} overflow-y-auto`}>
      {inbox.length === 0 && extraFriends.length === 0 && (
        <p className={`px-4 py-8 text-center font-display ${TEXTO_CHAT} text-text-faded`}>{t("addFriendsToChat")}</p>
      )}
      {inbox.map((c) => (
        <PickRow
          key={c.conversationId}
          name={c.otherName}
          avatar={c.otherAvatarUrl}
          hint={c.lastPreview}
          unread={c.unreadCount}
          open={openUserIds.has(c.otherUserId)}
          onClick={() => onPick({ userId: c.otherUserId, name: c.otherName, avatar: c.otherAvatarUrl })}
        />
      ))}
      {extraFriends.map((f) => (
        <PickRow
          key={f.friendUserId}
          name={f.friendUsername ?? t("friend")}
          avatar={f.friendAvatarUrl}
          open={openUserIds.has(f.friendUserId)}
          onClick={() => onPick({ userId: f.friendUserId, name: f.friendUsername ?? t("friend"), avatar: f.friendAvatarUrl })}
        />
      ))}
    </div>
  );
}

function PickRow({
  name,
  avatar,
  hint,
  unread,
  open,
  onClick,
}: {
  name: string;
  avatar: string | null;
  hint?: string | null;
  unread?: number;
  open: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("chat");
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-bg-elevated/60">
      <UserAvatar src={avatar ?? undefined} alt={name} fallback={name.slice(0, 2).toUpperCase()} size="sm" className="rounded-sm" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-display ${TEXTO_CHAT} font-semibold text-text-display`}>{name}</span>
        {hint && <span className="block truncate font-sans text-[12px] text-text-faded tela1440:text-[14px]">{hint}</span>}
      </span>
      {open && <span className="font-display text-[11px] text-text-faded">{t("open")}</span>}
      {!!unread && unread > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 font-display text-[11px] font-bold tabular-nums text-text-display">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
