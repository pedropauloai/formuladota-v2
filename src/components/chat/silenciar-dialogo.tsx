"use client";

// O admin silencia alguém no chat global: por 1 hora, 1 dia, 7 dias ou para sempre, com o motivo (opcional) e, quando vem
// de uma mensagem, apagando ela junto. Serve no chat e na página /admin/chat. Quem grava e confere é o servidor.

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/avatar";
import { plate } from "@/components/v2";
import { silenciarChatGlobal } from "@/actions/chat-global";
import { DURACOES, type Duracao } from "@/lib/chat-global/regras";

export interface AlvoDoSilencio {
  userId: string;
  nome: string;
  avatarUrl: string | null;
  /** A mensagem de onde veio, que pode sair junto. */
  mensagemId: number | null;
  texto?: string;
}

const ROTULO: Record<Duracao, string> = { "1h": "silenciar1h", "1d": "silenciar1d", "7d": "silenciar7d", sempre: "silenciarSempre" };

export function SilenciarDialogo({ alvo, onClose, onFeito }: { alvo: AlvoDoSilencio | null; onClose: () => void; onFeito?: (apagou: boolean) => void }) {
  const t = useTranslations("chat");
  const [duracao, setDuracao] = useState<Duracao>("1h");
  const [motivo, setMotivo] = useState("");
  const [apagar, setApagar] = useState(true);
  const [estado, setEstado] = useState<{ fase: "livre" | "enviando" } | { fase: "erro"; erro: string }>({ fase: "livre" });

  async function confirmar() {
    if (!alvo) return;
    setEstado({ fase: "enviando" });
    const apagou = apagar && alvo.mensagemId !== null;
    const r = await silenciarChatGlobal({ userId: alvo.userId, duracao, motivo, mensagemId: alvo.mensagemId, apagar: apagou });
    if (!r.ok) {
      setEstado({ fase: "erro", erro: r.erro });
      return;
    }
    setEstado({ fase: "livre" });
    setMotivo("");
    onFeito?.(apagou);
    onClose();
  }

  return (
    <Dialog.Root open={alvo !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content playSoundOnOpen={false} className="max-w-md space-y-4" data-chat-silenciar-dialogo="">
        <div className="flex items-center gap-3">
          {alvo && <UserAvatar src={alvo.avatarUrl ?? undefined} alt={alvo.nome} fallback={alvo.nome.slice(0, 2).toUpperCase()} size="sm" className="rounded-sm" />}
          <Dialog.Title>{t("silenciarTitulo", { nome: alvo?.nome ?? "" })}</Dialog.Title>
        </div>
        {alvo?.texto && <blockquote className="border-l-2 border-border-strong pl-3 text-sm italic text-text-body">{alvo.texto}</blockquote>}
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">{t("silenciarPorQuanto")}</legend>
          {DURACOES.map((d) => (
            <label key={d} className="flex items-center gap-2 rounded-sm border border-border-subtle px-3 py-2 text-sm text-text-body has-[:checked]:border-brand-primary has-[:checked]:text-text-display">
              <input type="radio" name="duracao" value={d} checked={duracao === d} onChange={() => setDuracao(d)} data-chat-silenciar-duracao={d} />
              {t(ROTULO[d])}
            </label>
          ))}
        </fieldset>
        <label className="block space-y-1 text-sm text-text-body">
          <span>{t("silenciarMotivo")}</span>
          <input
            value={motivo}
            maxLength={300}
            onChange={(e) => setMotivo(e.target.value)}
            data-chat-silenciar-motivo=""
            className="w-full rounded-sm border border-border-strong bg-bg-deep px-3 py-2 text-text-display"
          />
        </label>
        {alvo?.mensagemId !== null && alvo?.mensagemId !== undefined && (
          <label className="flex items-center gap-2 text-sm text-text-body">
            <input type="checkbox" checked={apagar} onChange={(e) => setApagar(e.target.checked)} data-chat-silenciar-apagar="" />
            {t("silenciarApagarJunto")}
          </label>
        )}
        {estado.fase === "erro" && <p role="alert" className="text-sm text-error">{estado.erro}</p>}
        <div className="flex justify-end gap-2">
          <Dialog.Close className={plate({ kind: "ghost", small: true })}>{t("cancelar")}</Dialog.Close>
          <button type="button" disabled={estado.fase === "enviando"} onClick={() => void confirmar()} className={plate({ kind: "brand", small: true })} data-chat-silenciar-confirmar="">
            {t("silenciar")}
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
