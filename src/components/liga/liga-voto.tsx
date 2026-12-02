"use client";

// O voto da primeira dobra da /liga: quantos já disseram Sim, as 50 casas da meta (uma por voto), o botão de votar
// Sim e, ao lado dele, a linha que avisa que o nick vai para a lista (só para quem está logado). Usa a mesma ação
// da enquete da coluna direita. Sem a enquete (flag desligada), mostra que ela foi encerrada.

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { CtaWarp, plate } from "@/components/v2";
import { META_LIGA } from "@/lib/enquete/liga";
import type { Enquete } from "@/lib/enquete/use-enquete";
import { useEnqueteDaPagina } from "./enquete-liga-provider";
import { EntrarComDiscord } from "./entrar-com-discord";

function CasasDaMeta({ sim }: { sim: number }) {
  const t = useTranslations("shell.enqueteLiga");
  return (
    <div
      role="progressbar"
      aria-label={t("goal", { meta: META_LIGA })}
      aria-valuemin={0}
      aria-valuemax={META_LIGA}
      aria-valuenow={Math.min(sim, META_LIGA)}
      aria-valuetext={t("progress", { sim, meta: META_LIGA })}
      className="grid h-3 grid-cols-[repeat(50,minmax(0,1fr))] gap-[2px]"
    >
      {Array.from({ length: META_LIGA }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn(
            "rounded-[1px] transition-colors [transition-duration:var(--motion-duration-standard)] motion-reduce:transition-none",
            i < sim ? "bg-gold shadow-[0_0_6px_var(--fd-raw-gold-glow)]" : "bg-bg-deep ring-1 ring-inset ring-border-subtle"
          )}
        />
      ))}
    </div>
  );
}

function Contagem({ sim }: { sim: number }) {
  const t = useTranslations("shell.enqueteLiga");
  return (
    <div className="flex items-end gap-3">
      <span className="font-display-condensed text-[4.75rem] leading-[0.8] text-gold tabular-nums [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">
        {sim}
      </span>
      <span className="pb-1 font-body text-sm leading-tight text-text-muted">
        <span className="block font-display-condensed text-2xl uppercase leading-none text-text-display">
          {t("deMeta", { meta: META_LIGA })}
        </span>
        {t("querJogar", { count: sim })}
      </span>
    </div>
  );
}

/** Antes do Sim: o botão e, embaixo, o aviso da lista (logado) ou o convite para entrar (visitante). */
function Votar({ enquete }: { enquete: Enquete }) {
  const t = useTranslations("shell.enqueteLiga");
  return (
    <div className="space-y-3">
      <button
        type="button"
        data-liga-votar
        disabled={enquete.pendente}
        onClick={() => enquete.votar("sim")}
        className={cn(plate({ kind: "cta", large: true }), "w-full sm:w-auto")}
      >
        <CtaWarp />
        <Check size={20} aria-hidden="true" />
        {t("votarSim")}
      </button>
      {enquete.logado ? (
        <p data-liga-aviso className="max-w-md font-body text-xs leading-relaxed text-text-muted">
          {t("listaAviso")}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="max-w-md font-body text-xs leading-relaxed text-text-muted">{t("visitanteLista")}</p>
          <EntrarComDiscord pequeno />
        </div>
      )}
    </div>
  );
}

/** Depois do Sim: na lista (com o tirar), Sim de antes do aviso (com o pôr) ou visitante (com o entrar). */
function Votou({ enquete }: { enquete: Enquete }) {
  const t = useTranslations("shell.enqueteLiga");
  const link = "font-display text-sm font-semibold uppercase tracking-wide text-text-muted underline-offset-4 hover:text-text-display hover:underline disabled:opacity-60";
  return (
    <div className="space-y-2" data-liga-votou>
      <p className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-play-primary">
        <Check size={20} aria-hidden="true" />
        {enquete.logado ? t("votouSim") : t("votoContado")}
      </p>
      {enquete.logado && enquete.estado.naLista && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm text-text-body">
          <span data-liga-na-lista>{t("naLista")}</span>
          <button type="button" data-liga-tirar disabled={enquete.pendente} onClick={enquete.tirarDaLista} className={link}>
            {t("tirarNome")}
          </button>
        </p>
      )}
      {enquete.logado && !enquete.estado.naLista && (
        <div className="space-y-2">
          <p className="font-body text-sm text-text-body">{t("votouAntes")}</p>
          <button type="button" data-liga-por disabled={enquete.pendente} onClick={enquete.porNaLista} className={plate({ kind: "ghost", small: true })}>
            {t("porNome")}
          </button>
          <p className="max-w-md font-body text-xs leading-relaxed text-text-muted">{t("listaAviso")}</p>
        </div>
      )}
      {!enquete.logado && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="max-w-md font-body text-xs leading-relaxed text-text-muted">{t("visitanteVotou")}</p>
          <EntrarComDiscord pequeno />
        </div>
      )}
    </div>
  );
}

export function LigaVoto() {
  const t = useTranslations("shell.enqueteLiga");
  const enquete = useEnqueteDaPagina();
  if (!enquete) return null;
  const { estado } = enquete;
  const metaBatida = estado.sim >= META_LIGA;
  return (
    <div data-liga-voto data-liga-sim={estado.sim} data-liga-estado-lista={estado.naLista} className="space-y-4" aria-busy={enquete.pendente}>
      <Contagem sim={estado.sim} />
      <CasasDaMeta sim={estado.sim} />
      <p className="font-body text-sm leading-relaxed text-text-body">
        {metaBatida ? t("metaBatida", { meta: META_LIGA }) : t("condicao", { meta: META_LIGA })}
      </p>
      {estado.minha === "sim" ? <Votou enquete={enquete} /> : <Votar enquete={enquete} />}
      {enquete.erro && (
        <p role="alert" className="font-body text-xs text-error">
          {t(`errors.${enquete.erro}`)}
        </p>
      )}
    </div>
  );
}
