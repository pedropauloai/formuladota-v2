"use client";

// Os outros 9 da partida, por time, com o botão de denunciar cada um (uma vez). O diálogo pede o motivo e um texto
// opcional; quem valida a regra é o banco, e a resposta dele vira a mensagem da tela.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Flag } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/avatar";
import { plate } from "@/components/v2";
import { denunciarJogador, type ResultadoDenuncia } from "@/actions/conduta";
import { MOTIVOS_DENUNCIA, type MotivoDenuncia } from "@/lib/conduta/regras";

export interface JogadorDenunciavel {
  userId: string;
  nome: string;
  avatar: string | null;
  heroi: string;
  time: "radiant" | "dire";
}

interface Props {
  lobbyId: string;
  dotaMatchId: string;
  jogadores: JogadorDenunciavel[];
  /** Quem já foi denunciado por quem olha, com o motivo. */
  feitas: Record<string, MotivoDenuncia>;
}

function Linha({ j, motivo, onDenunciar }: { j: JogadorDenunciavel; motivo: MotivoDenuncia | undefined; onDenunciar: () => void }) {
  const t = useTranslations("condutaLiga");
  return (
    <li className="flex items-center gap-3 py-2" data-conduta-jogador={j.userId}>
      <UserAvatar src={j.avatar ?? undefined} alt="" fallback={j.nome.slice(0, 2).toUpperCase()} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-sm font-semibold text-text-display">{j.nome}</span>
        <span className="block truncate text-xs text-text-muted">{j.heroi}</span>
      </span>
      {motivo ? (
        <span className={plate({ kind: "tag" })} data-conduta-denunciado={motivo}>
          {t("denunciado", { motivo: t(`motivo.${motivo}`) })}
        </span>
      ) : (
        <button type="button" onClick={onDenunciar} className={plate({ kind: "ghost", small: true })} data-conduta-denunciar={j.userId}>
          <Flag size={12} aria-hidden="true" />
          {t("denunciar")}
        </button>
      )}
    </li>
  );
}

export function DenunciaLista({ lobbyId, dotaMatchId, jogadores, feitas }: Props) {
  const t = useTranslations("condutaLiga");
  const router = useRouter();
  const [alvo, setAlvo] = useState<JogadorDenunciavel | null>(null);
  const [motivo, setMotivo] = useState<MotivoDenuncia>("comunicacao_toxica");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<ResultadoDenuncia | null>(null);
  const [locais, setLocais] = useState<Record<string, MotivoDenuncia>>({});
  const todas = { ...feitas, ...locais };

  function abrir(j: JogadorDenunciavel) {
    setAlvo(j);
    setMotivo("comunicacao_toxica");
    setTexto("");
    setErro(null);
  }

  async function enviar() {
    if (!alvo) return;
    setEnviando(true);
    const r = await denunciarJogador({ lobbyId, denunciadoId: alvo.userId, motivo, texto, dotaMatchId });
    setEnviando(false);
    if (r === "ok" || r === "ja_denunciou") {
      setLocais((l) => ({ ...l, [alvo.userId]: motivo }));
      setAlvo(null);
      router.refresh();
      return;
    }
    setErro(r);
  }

  const time = (lado: "radiant" | "dire") => jogadores.filter((j) => j.time === lado);
  return (
    <>
      <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
        {(["radiant", "dire"] as const).map((lado) => (
          <div key={lado}>
            <h3 className={`font-display text-xs font-bold uppercase tracking-[0.14em] ${lado === "radiant" ? "text-success" : "text-brand-text"}`}>
              {t(lado === "radiant" ? "iluminados" : "temidos")}
            </h3>
            <ul className="divide-y divide-border-subtle">
              {time(lado).map((j) => (
                <Linha key={j.userId} j={j} motivo={todas[j.userId]} onDenunciar={() => abrir(j)} />
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Dialog.Root open={alvo !== null} onOpenChange={(open) => !open && setAlvo(null)}>
        <Dialog.Content playSoundOnOpen={false} className="max-w-md" data-conduta-dialogo="">
          {/* O conteúdo vai dentro de um bloco próprio: o diálogo embrulha os filhos num bloco animado. */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {alvo && <UserAvatar src={alvo.avatar ?? undefined} alt="" fallback={alvo.nome.slice(0, 2).toUpperCase()} size="sm" />}
              <Dialog.Title>{alvo?.nome}</Dialog.Title>
            </div>
            <Dialog.Description>{t("partidaAnonima")}</Dialog.Description>
            <fieldset className="space-y-2">
              <legend className="text-sm text-text-body">{t("motivoRotulo")}</legend>
              {MOTIVOS_DENUNCIA.map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm text-text-body">
                  <input type="radio" name="motivo" value={m} checked={motivo === m} onChange={() => setMotivo(m)} data-conduta-motivo={m} />
                  {t(`motivo.${m}`)}
                </label>
              ))}
            </fieldset>
            <label className="block space-y-1 text-sm text-text-body">
              <span>{t("textoRotulo")}</span>
              <textarea
                value={texto}
                maxLength={500}
                rows={3}
                onChange={(e) => setTexto(e.target.value)}
                className="w-full rounded-sm border border-border-strong bg-bg-deep px-3 py-2 text-text-display"
                data-conduta-texto=""
              />
            </label>
            {erro && (
              <p role="alert" className="text-sm text-error">
                {t(`erro.${erro}`)}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close className={plate({ kind: "ghost", small: true })}>{t("cancelar")}</Dialog.Close>
              <button type="button" disabled={enviando} onClick={() => void enviar()} className={plate({ kind: "brand", small: true })} data-conduta-enviar="">
                {t("enviar")}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}
