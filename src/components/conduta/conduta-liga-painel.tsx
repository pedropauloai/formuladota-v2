// A situação do jogador na liga e o porquê de cada punição, em uma linha cada (spec, "Telas"). Só o próprio perfil:
// a leitura passa pela RLS do extrato, que devolve só as linhas do dono. Com a chave desligada, nada aparece.

import { getLocale, getTranslations } from "next-intl/server";
import { ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Panel } from "@/components/v2";
import { lerExtratoDe, type LinhaExtrato } from "@/lib/conduta/dados";
import { condutaLigaOn } from "@/lib/conduta/flag";
import { DIA_MS } from "@/lib/conduta/regras";
import { situacaoAtual, type Situacao } from "@/lib/conduta/situacao";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type T = Awaited<ReturnType<typeof getTranslations<"condutaLiga">>>;

const DATA_LOCAL: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };
const EXTRATO_DIAS = 180;

function textoDaSituacao(s: Situacao, t: T, data: (d: Date) => string): string {
  switch (s.tipo) {
    case "livre":
      return t("situacao.livre");
    case "aviso":
      return t("situacao.aviso", { data: data(s.desde) });
    case "baixa_prioridade":
      return s.ate ? t("situacao.baixaAte", { restantes: s.restantes, data: data(s.ate) }) : t("situacao.baixa", { restantes: s.restantes });
    case "suspenso":
      return t("situacao.suspenso", { data: data(s.ate) });
    case "banido":
      return t("situacao.banido");
  }
}

function textoDaPunicao(l: LinhaExtrato, t: T): string {
  if (l.punicao === "baixa_prioridade") return t("punicao.baixa_prioridade", { partidas: l.partidas ?? 0 });
  if (l.punicao === "suspensao") return t("punicao.suspensao", { dias: l.dias ?? 0 });
  return t(`punicao.${l.punicao}`);
}

/** O porquê, sem nada de quem denunciou: a fonte do dado, a decisão do PPA, a tolerância e a nota dele. */
function porque(l: LinhaExtrato, t: T): string[] {
  const partes: string[] = [];
  const saida = l.detalhe.saida;
  if (l.fonte === "saida_valve" && typeof saida === "number" && saida >= 1 && saida <= 6) {
    partes.push(t("porque.saida", { saida: t(`saida.s${saida as 1 | 2 | 3 | 4 | 5 | 6}`) }));
  }
  const segundos = l.detalhe.segundos;
  if (l.fonte === "desconexao" && typeof segundos === "number") partes.push(t("porque.desconexao", { minutos: Math.max(1, Math.round(segundos / 60)) }));
  if (l.origem === "admin") partes.push(t("porque.admin"));
  if (l.tolerancia) partes.push(t("porque.tolerancia"));
  if (l.punicao === "baixa_prioridade" && l.partidas) partes.push(t("porque.cumpridas", { cumpridas: l.cumpridas, partidas: l.partidas }));
  if (l.observacao) partes.push(l.observacao);
  return partes;
}

const ICONE = { livre: ShieldCheck, aviso: ShieldAlert, baixa_prioridade: ShieldAlert, suspenso: ShieldAlert, banido: ShieldX } as const;
const COR = { livre: "text-success", aviso: "text-warning", baixa_prioridade: "text-warning", suspenso: "text-error", banido: "text-error" } as const;

export async function CondutaLigaPainel({ userId }: { userId: string }) {
  if (!(await condutaLigaOn())) return null;
  const supabase = await createClient();
  const [linhas, t, locale] = await Promise.all([lerExtratoDe(supabase, userId, 100), getTranslations("condutaLiga"), getLocale()]);
  const agora = new Date();
  const fmt = new Intl.DateTimeFormat(DATA_LOCAL[locale] ?? "pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
  const data = (d: Date) => fmt.format(d);
  const situacao = situacaoAtual(linhas, agora);
  const Icone = ICONE[situacao.tipo];
  const recentes = linhas.filter((l) => l.criadoEm.getTime() >= agora.getTime() - EXTRATO_DIAS * DIA_MS);

  return (
    <Panel as="section" className="space-y-4 p-6 2xl:p-8" aria-label={t("ligaTitulo")} data-conduta-liga={situacao.tipo}>
      <div className="flex flex-col gap-2">
        <span className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-text-muted">{t("situacaoRotulo")}</span>
        <p role="status" className={cn("inline-flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide", COR[situacao.tipo])} data-conduta-situacao="">
          <Icone size={22} strokeWidth={2.25} aria-hidden="true" />
          {textoDaSituacao(situacao, t, data)}
        </p>
      </div>
      {recentes.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.08em] text-text-faded">{t("extratoTitulo")}</h3>
          <ul className="divide-y divide-border-subtle" data-conduta-extrato="">
            {recentes.map((l) => (
              <li key={l.id} className={cn("flex flex-wrap items-baseline gap-x-2 py-2 text-sm", l.revogadoEm && "opacity-60")} data-conduta-linha={l.punicao}>
                <span className="tabular-nums text-text-muted">{data(l.criadoEm)}</span>
                <span className="font-semibold text-text-display">{textoDaPunicao(l, t)}</span>
                <span className="text-text-body">· {t(`motivo.${l.motivo}`)}</span>
                {l.dotaMatchId && (
                  <Link href={`/partida/historico/${l.dotaMatchId}`} className="text-text-body underline-offset-2 hover:underline">
                    · {t("partida", { id: l.dotaMatchId })}
                  </Link>
                )}
                {porque(l, t).map((p) => (
                  <span key={p} className="text-text-muted">
                    · {p}
                  </span>
                ))}
                {l.revogadoEm && <span className="font-semibold uppercase tracking-wide text-text-muted">· {t("revogada")}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
