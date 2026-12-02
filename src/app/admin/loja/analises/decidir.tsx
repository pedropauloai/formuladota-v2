"use client";

// Os botões do PPA em cada pedido: "Analisada" abre o campo do link do VOD (opcional) e "Recusar" abre o do motivo
// (obrigatório). Na analisada, o link pode chegar depois, quando o VOD existir. Cada pedido espera só a própria ação.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Link2, X } from "lucide-react";
import { plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { ANALISE_LIVE } from "@/lib/analise/live";
import { decidirAnalise } from "./actions";

const CAMPO = "h-9 min-w-0 flex-1 rounded-sm border border-border-strong bg-bg-deep px-3 text-sm text-text-display placeholder:text-text-faded";

type Modo = "botoes" | "analisada" | "recusar";

export function DecidirPedido({ id, status, vodUrl }: { id: string; status: "na_fila" | "analisada"; vodUrl: string | null }) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("botoes");
  const [texto, setTexto] = useState(vodUrl ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  const abrir = (m: Modo) => {
    setErro(null);
    setTexto(m === "analisada" ? (vodUrl ?? "") : "");
    setModo(m);
  };
  const confirmar = () =>
    start(async () => {
      setErro(null);
      const r = await decidirAnalise(modo === "recusar" ? { id, status: "recusada", motivo: texto } : { id, status: "analisada", vodUrl: texto });
      if (!r.ok) {
        setErro(r.error ?? "Não deu certo.");
        return;
      }
      setModo("botoes");
      router.refresh();
    });

  if (modo === "botoes") {
    return status === "na_fila" ? (
      <span className="flex flex-wrap gap-2" data-decidir={id}>
        <button type="button" onClick={() => abrir("analisada")} className={plate({ kind: "cta", small: true })} data-acao="analisada">
          <Check size={14} aria-hidden="true" />
          Analisada
        </button>
        <button type="button" onClick={() => abrir("recusar")} className={plate({ kind: "ghost", small: true })} data-acao="recusar">
          <X size={14} aria-hidden="true" />
          Recusar
        </button>
      </span>
    ) : (
      <button type="button" onClick={() => abrir("analisada")} className={plate({ kind: "ghost", small: true })} data-decidir={id} data-acao="vod">
        <Link2 size={14} aria-hidden="true" />
        {vodUrl ? "Trocar o link" : "Pôr o link do VOD"}
      </button>
    );
  }

  const recusar = modo === "recusar";
  return (
    <form
      className="flex w-full flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        confirmar();
      }}
      data-decidir={id}
      data-modo={modo}
    >
      <span className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={recusar ? ANALISE_LIVE.linhaMax : ANALISE_LIVE.vodMax}
          placeholder={recusar ? "Motivo, em uma linha" : "Link do momento no VOD (opcional)"}
          aria-label={recusar ? "Motivo da recusa" : "Link do momento no VOD"}
          className={CAMPO}
          data-campo={recusar ? "motivo" : "vod"}
        />
        <button type="submit" disabled={pendente} className={plate({ kind: recusar ? "brand" : "cta", small: true })} data-confirmar={pendente ? "enviando" : "pronto"}>
          {recusar ? "Recusar" : status === "na_fila" ? "Marcar analisada" : "Salvar"}
        </button>
        <button type="button" disabled={pendente} onClick={() => setModo("botoes")} className={plate({ kind: "ghost", small: true })}>
          Voltar
        </button>
      </span>
      {erro && (
        <span role="alert" className={cn("text-sm text-error")} data-erro="">
          {erro}
        </span>
      )}
    </form>
  );
}
