"use client";

// O botão "Pedir análise na live" de uma partida: abre a confirmação com a partida, a linha opcional para o PPA e o
// aviso de que o pedido usa a análise do mês. Na lista é só o ícone (a coluna não cabe o texto); no relatório, o botão
// inteiro. Pedido aceito recarrega a página com o estado novo. Antes do 8º dia da assinatura nova (a carência), o
// botão aparece e a confirmação diz em uma linha quando o pedido abre; o banco recusa do mesmo jeito.

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Radio } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { ANALISE_LIVE } from "@/lib/analise/live";
import { pedirAnaliseNaLive } from "@/app/minhas-partidas/live-actions";
import { confirmarPedidoNaLive } from "./live-pedir-resposta";

type Resposta = Awaited<ReturnType<typeof confirmarPedidoNaLive>>;

const ERROS: Record<Exclude<Resposta, { ok: true }>["motivo"], string> = {
  pedido_aberto: "liveErroAberto",
  periodo_usado: "liveErroUsado",
  carencia: "liveErroCarencia",
  sem_battlepass: "liveErroSemBattlepass",
  partida_alheia: "liveErroPartida",
  invalido: "liveErroFalhou",
  falhou: "liveErroFalhou",
  sem_confirmacao: "liveErroSemConfirmacao",
};

interface Props {
  id: string;
  /** "linha": o ícone da lista; "relatorio": o botão inteiro da página do relatório. */
  variante: "linha" | "relatorio";
  /** Herói, resultado e data: a pessoa confere a partida antes de pedir. */
  resumo: string;
  /** Na carência, a linha de quando o pedido abre (já traduzida); a confirmação mostra só ela. */
  carencia?: string | null;
}

export function PedirNaLive({ id, variante, resumo, carencia = null }: Props) {
  const t = useTranslations("minhasPartidas");
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  const enviar = () =>
    start(async () => {
      setErro(null);
      const r = await confirmarPedidoNaLive(() => pedirAnaliseNaLive({ id, nota }));
      if (r.ok) {
        setAberto(false);
        router.refresh();
        return;
      }
      setErro(t(ERROS[r.motivo]));
    });

  const linha = variante === "linha";
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={t("livePedirAria", { id })}
        title={linha ? t("livePedir") : undefined}
        className={cn(linha ? cn(plate({ kind: "ghost", small: true }), "size-9 min-h-9 px-0") : plate({ kind: "cta" }))}
        data-pedir-live={id}
      >
        <Radio size={linha ? 15 : 16} aria-hidden="true" />
        {!linha && t("livePedir")}
      </button>
      <Dialog.Root open={aberto} onOpenChange={(open) => !pendente && setAberto(open)}>
        <Dialog.Content playSoundOnOpen={false} className="max-w-md space-y-4" data-live-dialogo={id}>
          <Dialog.Title>{t("livePedir")}</Dialog.Title>
          <Dialog.Description>{resumo}</Dialog.Description>
          {carencia ? (
            <>
              <p className="font-body text-sm text-text-body" data-live-carencia="">
                {carencia}
              </p>
              <div className="flex justify-end">
                <Dialog.Close className={plate({ kind: "ghost", small: true })}>{t("liveFechar")}</Dialog.Close>
              </div>
            </>
          ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              enviar();
            }}
          >
            <label className="block space-y-1.5 font-body text-sm text-text-body">
              <span>{t("liveNotaRotulo")}</span>
              <input
                value={nota}
                maxLength={ANALISE_LIVE.linhaMax}
                onChange={(e) => setNota(e.target.value)}
                placeholder={t("liveNotaDica")}
                className="w-full rounded-sm border border-border-strong bg-bg-deep px-3 py-2 text-text-display placeholder:text-text-faded"
                data-live-nota=""
              />
            </label>
            <p className="font-body text-xs text-text-muted">{t("liveRegra")}</p>
            {erro && (
              <p role="alert" className="font-body text-sm text-brand-text" data-live-erro="">
                {erro}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close className={plate({ kind: "ghost", small: true })} disabled={pendente}>
                {t("liveCancelar")}
              </Dialog.Close>
              <button type="submit" disabled={pendente} className={plate({ kind: "cta", small: true })} data-live-enviar={pendente ? "enviando" : "pronto"}>
                {t("liveEnviar")}
              </button>
            </div>
          </form>
          )}
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}
