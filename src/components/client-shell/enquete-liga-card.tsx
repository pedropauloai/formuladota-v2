"use client";

// Enquete da Liga do FORMULADOTA na coluna direita, no lugar do Top do ranking (flag enquete_liga).
// Um clique vota e dá para trocar. O resultado e a lista de quem quer jogar só aparecem depois do voto, para não
// puxar a resposta. Logado, a linha embaixo dos botões avisa que o Sim põe o nick e a foto na lista (migration 260).
// O link do pé leva à /liga, que explica como a liga vai funcionar.

import { useTranslations } from "next-intl";
import { ArrowRight, Swords } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate, textLink } from "@/components/v2";
import { META_LIGA, RESPOSTAS, progressoDaMeta } from "@/lib/enquete/liga";
import { useEnquete, type Enquete, type EnqueteInicial } from "@/lib/enquete/use-enquete";
import { Rostos } from "@/components/liga/rostos";
import { EntrarComDiscord } from "@/components/liga/entrar-com-discord";
import { CardHeader } from "./sidebar-card-header";

// Resposta escolhida acesa como a aba de filtro do kit: texto claro e a linha vermelha por baixo.
const ESCOLHIDA =
  "aria-pressed:border-brand-primary/70 aria-pressed:text-text-display aria-pressed:shadow-[inset_0_-2px_0_var(--color-brand-primary)]";

/** Quantas fotos cabem numa fileira do card; o resto vira "+N". */
const FOTOS_NO_CARD = 8;

export function EnqueteLigaCard({ initial }: { initial: EnqueteInicial }) {
  const t = useTranslations("shell.enqueteLiga");
  const enquete = useEnquete(initial);
  const { estado, pendente, erro } = enquete;

  return (
    <article data-enquete="liga" className={cn(panel("neutral"), "overflow-hidden")}>
      <CardHeader icon={Swords} title={t("question")} />
      <div className="space-y-3 p-3" aria-busy={pendente}>
        <p data-enquete-condicao className="font-body text-xs leading-relaxed text-text-body">{t("detail")}</p>
        <div role="group" aria-label={t("question")} className="grid grid-cols-3 gap-2">
          {RESPOSTAS.map((r) => (
            <button
              key={r}
              type="button"
              data-resposta={r}
              aria-pressed={estado.minha === r}
              onClick={() => enquete.votar(r)}
              className={cn(plate({ kind: "ghost", small: true }), "w-full px-2", ESCOLHIDA)}
            >
              {t(`answers.${r}`)}
            </button>
          ))}
        </div>
        {enquete.logado && estado.minha !== "sim" && (
          <p data-enquete-aviso className="font-body text-[0.7rem] leading-snug text-text-faded">
            {t("listaAviso")}
          </p>
        )}
        {estado.minha && <Resultado enquete={enquete} />}
        {erro && (
          <p role="alert" className="font-body text-xs text-error">
            {t(`errors.${erro}`)}
          </p>
        )}
      </div>
      <Link href="/liga" data-enquete-como-funciona className={cn(textLink, "flex justify-center border-t border-border-subtle px-3 py-2.5 hover:bg-bg-elevated")}>
        {t("comoFunciona")}
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </article>
  );
}

function Resultado({ enquete }: { enquete: Enquete }) {
  const t = useTranslations("shell.enqueteLiga");
  const { estado, lista } = enquete;
  return (
    <div data-enquete-sim={estado.sim} className="space-y-1.5">
      <p className="font-body text-sm text-text-body">
        <span className="font-display font-bold tabular-nums text-gold">{estado.sim}</span>{" "}
        {t("simCount", { count: estado.sim })}
      </p>
      <div
        role="progressbar"
        aria-label={t("goal", { meta: META_LIGA })}
        aria-valuemin={0}
        aria-valuemax={META_LIGA}
        aria-valuenow={Math.min(estado.sim, META_LIGA)}
        aria-valuetext={t("progress", { sim: estado.sim, meta: META_LIGA })}
        className="h-1.5 overflow-hidden rounded-sm bg-bg-deep ring-1 ring-inset ring-border-subtle"
      >
        <div
          className="h-full bg-gold transition-[width] [transition-duration:var(--motion-duration-standard)] [transition-timing-function:var(--motion-ease-soft-landing)] motion-reduce:transition-none"
          style={{ width: `${progressoDaMeta(estado.sim)}%` }}
        />
      </div>
      <p className="font-body text-xs text-text-muted">{t("goal", { meta: META_LIGA })}</p>
      {lista.length > 0 && <Rostos lista={lista} tamanho="fileira" max={FOTOS_NO_CARD} className="pt-1" />}
      <SuaLista enquete={enquete} />
      {estado.talvez !== null && estado.nao !== null && (
        <p data-enquete-admin className="font-body text-xs text-text-faded">
          {t("adminTotals", { talvez: estado.talvez, nao: estado.nao })}
        </p>
      )}
    </div>
  );
}

/** A linha de quem votou Sim: na lista (com o tirar), Sim de antes do aviso (com o pôr) ou visitante (com o entrar). */
function SuaLista({ enquete }: { enquete: Enquete }) {
  const t = useTranslations("shell.enqueteLiga");
  const { estado, logado, pendente } = enquete;
  if (estado.minha !== "sim") return null;
  const acao = "font-display text-xs font-semibold uppercase tracking-wide text-text-muted underline-offset-4 hover:text-text-display hover:underline disabled:opacity-60";
  if (!logado) {
    return (
      <div className="space-y-2 pt-1">
        <p className="font-body text-xs leading-snug text-text-muted">{t("visitanteVotou")}</p>
        <EntrarComDiscord pequeno />
      </div>
    );
  }
  if (estado.naLista) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 font-body text-xs text-text-body">
        <span data-enquete-na-lista>{t("naLista")}</span>
        <button type="button" data-enquete-tirar disabled={pendente} onClick={enquete.tirarDaLista} className={acao}>
          {t("tirarNome")}
        </button>
      </p>
    );
  }
  return (
    <div className="space-y-1 pt-1">
      <button type="button" data-enquete-por disabled={pendente} onClick={enquete.porNaLista} className={acao}>
        {t("porNome")}
      </button>
      <p className="font-body text-[0.7rem] leading-snug text-text-faded">{t("listaAviso")}</p>
    </div>
  );
}
