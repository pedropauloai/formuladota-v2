// Tab Conduta: a honra real (soma do honor_ledger, get_honor_score) e a situação de conduta (aprovada,
// advertida, suspensa ou banida). Antes mostrava a faixa de nível como se fosse honra; desde 01/12/2026 a
// faixa saiu da tela e a honra fica só na moderação (Mural, suspensão, banimento). O número de advertências
// e as análises de coaching são pessoais: só no próprio perfil, como a situação na liga (chave conduta_liga).

import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Panel, plate } from "@/components/v2";
import { createClient } from "@/lib/supabase/server";
import { CoachingReviewsList } from "./coaching-reviews-list";
import { CondutaLigaPainel } from "@/components/conduta/conduta-liga-painel";
import type { CoachingReview } from "@/lib/queries/coaching-reviews";
import { cn } from "@/lib/utils";

interface Props {
  userId: string;
  isOwn: boolean;
  behaviorStatus: string | null;
  coachingReviews: CoachingReview[];
}

type Situacao = "ok" | "warned" | "suspended" | "banned";

function situacaoDe(status: string | null): Situacao {
  return status === "warned" || status === "suspended" || status === "banned" ? status : "ok";
}

const SITUACAO: Record<Situacao, { chave: string; cor: string; icone: typeof ShieldCheck }> = {
  ok: { chave: "condutaAprovada", cor: "text-success", icone: ShieldCheck },
  warned: { chave: "condutaAdvertida", cor: "text-warning", icone: ShieldAlert },
  suspended: { chave: "condutaSuspensa", cor: "text-warning", icone: ShieldAlert },
  banned: { chave: "condutaBanida", cor: "text-error", icone: ShieldX },
};

async function lerConduta(userId: string, isOwn: boolean) {
  const supabase = await createClient();
  const [{ data: honra }, proprio] = await Promise.all([
    supabase.rpc("get_honor_score", { p_user_id: userId }),
    isOwn
      ? Promise.all([
          supabase.from("profiles").select("suspended_until").eq("id", userId).maybeSingle(),
          supabase.from("user_warnings").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "aplicada"),
        ])
      : Promise.resolve(null),
  ]);
  return {
    honra: typeof honra === "number" ? honra : 0,
    suspensaAte: (proprio?.[0].data?.suspended_until as string | null | undefined) ?? null,
    advertencias: proprio ? (proprio[1].count ?? 0) : null,
  };
}

const VALOR = "font-display-condensed text-[3rem] leading-[0.85] tabular-nums";

function Numero({ rotulo, children, ...dados }: { rotulo: string; children: ReactNode } & Record<`data-${string}`, string | number>) {
  return (
    <div className="flex flex-col gap-2" {...dados}>
      <span className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-text-muted">{rotulo}</span>
      {children}
    </div>
  );
}

export async function TabConduta({ userId, isOwn, behaviorStatus, coachingReviews }: Props) {
  const [t, locale, conduta] = await Promise.all([getTranslations("perfil"), getLocale(), lerConduta(userId, isOwn)]);
  const situacao = situacaoDe(behaviorStatus);
  const { chave, cor, icone: Icone } = SITUACAO[situacao];
  const ate =
    situacao === "suspended" && conduta.suspensaAte
      ? new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(conduta.suspensaAte))
      : null;

  return (
    <div className="space-y-5" data-conduta={situacao}>
      <Panel
        as="section"
        className="grid items-end gap-x-14 gap-y-6 p-6 sm:grid-cols-[repeat(3,max-content)_minmax(0,1fr)] 2xl:p-8"
        aria-label={t("condutaAria")}
      >
        <Numero rotulo={t("honraTitulo")} data-conduta-honra={conduta.honra}>
          <span className={cn(VALOR, "text-gold [text-shadow:0_0_18px_var(--fd-raw-gold-glow)]")}>{conduta.honra}</span>
        </Numero>
        <Numero rotulo={t("situacaoTitulo")} data-conduta-situacao={situacao}>
          <span role="status" className={cn(VALOR, "inline-flex items-center gap-2 uppercase", cor)}>
            <Icone size={28} strokeWidth={2.25} aria-hidden="true" />
            {t(chave)}
          </span>
          {ate && <span className="text-sm text-text-muted">{t("suspensaAte", { data: ate })}</span>}
        </Numero>
        {conduta.advertencias !== null && (
          <Numero rotulo={t("warnings")} data-conduta-advertencias={conduta.advertencias}>
            <span className={cn(VALOR, "text-text-display")}>{conduta.advertencias}</span>
          </Numero>
        )}
        <Link href="/codigo-de-conduta" className={cn(plate({ kind: "ghost", small: true }), "justify-self-start sm:justify-self-end")}>
          {t("rereadCodeOfConduct")}
          <ExternalLink size={12} aria-hidden="true" />
        </Link>
      </Panel>

      {isOwn && <CondutaLigaPainel userId={userId} />}

      {/* Análises de coaching recebidas: só com alguma, porque as sessões com PRO estão desligadas. */}
      {isOwn && coachingReviews.length > 0 && (
        <Panel as="section" className="space-y-3 p-5">
          <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.08em] text-text-faded">{t("coachingReviewsTitle")}</h3>
          <CoachingReviewsList reviews={coachingReviews} emptyLabel={t("coachingReviewsEmpty")} />
        </Panel>
      )}
    </div>
  );
}
