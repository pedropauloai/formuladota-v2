"use client";

// Arrependimento na /planos/shards: os pacotes que ainda se devolvem (pagos há menos de 7 dias e nunca usados) e os que
// já começaram a voltar. Devolver pede o segundo toque: o dinheiro volta pelo Mercado Pago e os Shards saem do
// saldo na mesma operação (regra do "não gasto" em docs/loja/shards.md).

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { ShardIcon } from "./shard-icon";
import { useSound } from "@/lib/sound/hooks";
import { formatPrice } from "@/lib/loja/money";
import { formatarNumero } from "@/lib/progresso/extrato";
import type { PacoteADevolver } from "@/lib/loja/shards/pagina";
import { devolverPacoteDeShards, type DevolverResult } from "@/app/planos/shards-actions";
import { panel, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { SECAO, TITULO_SECAO } from "./estilo";
import { useConfirmacao } from "./use-confirmacao";

const DIA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const HORA = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

function Linha({ pacote, armado, ocupado, onDevolver }: { pacote: PacoteADevolver; armado: boolean; ocupado: boolean; onDevolver: () => void }) {
  const t = useTranslations("shards");
  const preco = formatPrice(pacote.valorCents);
  const andamento = pacote.ate === null;
  return (
    <li data-shards-devolucao={pacote.id} data-andamento={andamento ? "1" : "0"} className={cn(panel("neutral"), "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
      <div className="min-w-0 space-y-0.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-text-display">
          <ShardIcon size={14} />
          {t("refundRow", { count: formatarNumero(pacote.shards), price: preco, date: DIA.format(new Date(pacote.pagoEm)) })}
        </p>
        <p className="text-sm text-text-muted">
          {andamento ? t("refundInProgress") : t("refundUntil", { date: DIA.format(new Date(pacote.ate as string)), time: HORA.format(new Date(pacote.ate as string)) })}
        </p>
      </div>
      <button type="button" data-shards-devolver={pacote.id} data-armado={armado ? "1" : "0"} disabled={ocupado} onClick={onDevolver} className={plate({ kind: armado ? "brand" : "ghost", small: true })}>
        <RotateCcw size={14} aria-hidden="true" />
        {ocupado ? t("refunding") : andamento ? t("refundRetry") : armado ? t("refundConfirm", { price: preco }) : t("refundCta", { price: preco })}
      </button>
    </li>
  );
}

export function Devolucoes({ pacotes }: { pacotes: PacoteADevolver[] }) {
  const t = useTranslations("shards");
  const router = useRouter();
  const play = useSound();
  const { alvo, armar, desarmar } = useConfirmacao();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recado, setRecado] = useState<{ texto: string; ok: boolean } | null>(null);
  const [, startTransition] = useTransition();
  if (pacotes.length === 0 && !recado) return null;

  const devolver = (pacote: PacoteADevolver) => {
    // A devolução já começada só repete o estorno: não pede o segundo toque.
    if (pacote.ate !== null && alvo !== pacote.id) {
      armar(pacote.id);
      return;
    }
    desarmar();
    setOcupado(pacote.id);
    setRecado(null);
    startTransition(async () => {
      const r = await devolverPacoteDeShards(pacote.id).catch((): DevolverResult => ({ ok: false, error: "falhou" }));
      if (r.ok) {
        play("confirm");
        setRecado({ texto: t("refundDone", { price: formatPrice(r.valorCents), count: formatarNumero(r.shards) }), ok: true });
      } else {
        play("error");
        setRecado({ texto: "motivo" in r ? t(`errors.${r.motivo}`) : t(`errors.${r.error}`), ok: false });
      }
      router.refresh();
      setOcupado(null);
    });
  };

  return (
    <section aria-labelledby="shards-devolver" className={SECAO}>
      <h2 id="shards-devolver" className={TITULO_SECAO}>
        {t("refundTitle")}
      </h2>
      {recado && (
        <p role={recado.ok ? "status" : "alert"} data-shards-recado-devolucao={recado.ok ? "ok" : "erro"} className={cn("flex items-center gap-2 rounded-sm border px-3 py-2 text-sm", recado.ok ? "border-success/40 bg-success/10 text-text-display" : "border-error/40 bg-error/10 text-text-body")}>
          {recado.ok && <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden="true" />}
          {recado.texto}
        </p>
      )}
      {pacotes.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {pacotes.map((p) => (
            <Linha key={p.id} pacote={p} armado={alvo === p.id} ocupado={ocupado === p.id} onDevolver={() => devolver(p)} />
          ))}
        </ul>
      )}
    </section>
  );
}
