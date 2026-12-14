// /admin/battlepass: quem assina, como paga e em que plano, até quando vale, quando cai o próximo bônus de Shards, o
// que falta devolver na garantia e o placar do teste de 30 dias. A página verifica o admin antes de qualquer leitura.
// A recorrência usa uma projeção agregada distinta; a lista mantém a leitura anterior pela sessão.

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getIdentityMap } from "@/lib/queries/identities";
import { formatBrl } from "@/lib/battlepass/config";
import { buildAdminView, type AdminPaymentRow, type AdminSubscriptionRow } from "@/lib/battlepass/admin-view";
import { medirRecorrencia, META_BATTLEPASS_CENTS, type AssinaturaRecorrencia, type PagamentoRecorrencia } from "@/lib/battlepass/admin-recorrencia";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { UserAvatar } from "@/components/ui/avatar";
import { UserHoverCard } from "@/components/profile/user-hover-card";

export const metadata = { title: "Battlepass | Admin FORMULADOTA" };
export const revalidate = 0;

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const DATETIME = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const fmt = (iso: string | null, f = DATE) => (iso ? f.format(new Date(iso)) : "sem data");

type SearchParams = Promise<{ testes?: string }>;

function Card({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-border-strong bg-bg-base p-4">
      <p className="text-xs text-text-muted">{title}</p>
      <p className="mt-1 font-display text-2xl tabular-nums text-text-display">{value}</p>
      {hint && <p className="mt-1 text-xs text-text-muted">{hint}</p>}
    </div>
  );
}

// Só chamada abaixo, depois do requireAdminPage da própria rota. A sessão comum só lista
// as próprias assinaturas pela RLS, então não serve para calcular o total da loja.
async function lerRecorrenciaDaLoja(now: Date) {
  try {
    const supabase = createServiceClient();
    const iso = now.toISOString();
    const [s, p] = await Promise.all([
      supabase.from("subscriptions")
        .select("id,user_id,status,provider,tier,next_payment_date,cancelled_at,is_test", { count: "exact" })
        .eq("tier", "battlepass").eq("is_test", false).in("provider", ["mp", "pix"])
        .in("status", ["authorized", "cancelled"]).gt("next_payment_date", iso)
        .order("id").limit(1000).returns<AssinaturaRecorrencia[]>(),
      supabase.from("subscription_payments")
        .select("subscription_id,user_id,status,plano,paid_amount_cents,paid_at,refund_requested_at,period_start,period_end,is_test", { count: "exact" })
        .eq("status", "pago").eq("is_test", false).or(`period_end.gt.${iso},period_end.is.null`)
        .order("id").limit(1000).returns<PagamentoRecorrencia[]>(),
    ]);
    if (!s.error && !p.error) {
      return medirRecorrencia(s.data ?? [], p.data ?? [], { assinaturas: s.count, pagamentos: p.count }, now);
    }
  } catch {
    // Falha de leitura não vira zero nem derruba o restante do painel.
  }
  return { estado: "indisponivel" } as const;
}

export default async function AdminBattlepassPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const showTests = (await searchParams).testes === "1";
  const supabase = await createClient();
  const now = new Date();
  const [subs, payments, recorrencia] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, user_id, status, provider, tier, plano, next_payment_date, started_at, cancelled_at, is_test, created_at")
      .eq("tier", "battlepass")
      .eq("is_test", showTests)
      .order("created_at", { ascending: false })
      .limit(500)
      .returns<AdminSubscriptionRow[]>(),
    supabase
      .from("subscription_payments")
      .select("id, subscription_id, user_id, method, status, plano, amount_cents, paid_amount_cents, mp_payment_id, paid_at, refund_requested_at, period_start, period_end, is_test")
      .eq("is_test", showTests)
      .order("created_at", { ascending: false })
      .limit(2000)
      .returns<AdminPaymentRow[]>(),
    showTests ? Promise.resolve(null) : lerRecorrenciaDaLoja(now),
  ]);
  const failed = subs.error ?? payments.error;
  if (failed) throw new Error(`ler o Battlepass falhou: ${failed.message}`);
  const view = buildAdminView(subs.data ?? [], payments.data ?? [], now);
  const identities = await getIdentityMap(supabase, [...new Set([...view.members.map((m) => m.userId), ...view.refunds.map((r) => r.userId)])]);
  const who = (id: string) => {
    const name = identities.get(id)?.name ?? "Jogador";
    return (
      <UserHoverCard userId={id} className="flex min-w-0 items-center gap-2 text-text-display">
        <UserAvatar src={identities.get(id)?.avatarUrl ?? undefined} alt={name} fallback={name.slice(0, 2).toUpperCase()} size="xs" />
        <span className="truncate">{name}</span>
      </UserHoverCard>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-3xl uppercase tracking-wide text-text-display">Battlepass</h1>
        <a href={showTests ? "/admin/battlepass" : "/admin/battlepass?testes=1"} className="text-sm text-text-muted underline-offset-2 hover:underline">
          {showTests ? "ver os de verdade" : "ver os de teste"}
        </a>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          title="Assinantes com acesso agora"
          value={String(view.activeCount)}
          hint={`${view.activeCard} no cartão, ${view.activePix} no Pix; ${view.activeAnnual} no anual`}
        />
        <Card title="Recebido neste mês" value={formatBrl(view.monthCents)} hint="antes da taxa" />
        <Card title="Teste de 30 dias" value={`${view.test.payers} pagante${view.test.payers === 1 ? "" : "s"}`} hint={view.test.label} />
        <Card title="Reembolsos a fazer" value={String(view.refunds.length)} hint={view.refunds.length ? formatBrl(view.refunds.reduce((s, r) => s + r.amountCents, 0)) : "nenhum"} />
      </div>

      {recorrencia && (
        <section aria-labelledby="meta-recorrencia" className="space-y-3 rounded-md border border-border-strong bg-bg-base p-4 md:p-5">
          <h2 id="meta-recorrencia" className="font-display text-xl uppercase tracking-wide text-text-display">Meta de recorrência do Battlepass</h2>
          {recorrencia.estado === "confirmado" ? (
            <>
              <p className="font-display text-2xl tabular-nums text-text-display">{formatBrl(recorrencia.mrrCents)}/mês <span className="text-sm text-text-muted">de {formatBrl(META_BATTLEPASS_CENTS)}/mês</span></p>
              <progress aria-label="Progresso da meta de receita mensal" className="block w-full" max={META_BATTLEPASS_CENTS}
                value={Math.min(recorrencia.mrrCents, META_BATTLEPASS_CENTS)} />
              <p className="text-sm text-text-muted">{recorrencia.pagantes} com pagamento vigente · {recorrencia.mensal} no mensal · {recorrencia.anual} no anual</p>
              <p className="text-xs text-text-muted">Valores pagos antes de taxas. Anuais divididos por 12; acessos sem cobrança não entram.</p>
            </>
          ) : <p className="text-sm text-text-muted">Não foi possível apurar a recorrência com os registros disponíveis.</p>}
        </section>
      )}

      {view.refunds.length > 0 && (
        <section className="space-y-2 rounded-md border border-error/40 bg-bg-base p-4">
          <h2 className="font-display text-xl uppercase tracking-wide text-text-display">Devolver no Mercado Pago</h2>
          <p className="text-xs text-text-muted">O acesso já terminou.</p>
          <ul className="divide-y divide-border-subtle text-sm">
            {view.refunds.map((r) => (
              <li key={r.paymentId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                {who(r.userId)}
                <span className="tabular-nums text-text-body">{formatBrl(r.amountCents)}</span>
                <span className="text-text-muted">
                  {r.method === "pix" ? "Pix" : "cartão"} {r.plano} · pagamento {r.mpPaymentId ?? "sem ID"}
                </span>
                <span className="text-text-muted">pedido em {fmt(r.requestedAt, DATETIME)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2 rounded-md border border-border-strong bg-bg-base p-4">
        <h2 className="font-display text-xl uppercase tracking-wide text-text-display">Assinantes</h2>
        {view.members.length === 0 ? (
          <p className="text-sm text-text-muted">Ninguém assinou ainda.</p>
        ) : (
          <ul className="divide-y divide-border-subtle text-sm">
            {view.members.map((m) => (
              <li key={m.subscriptionId} className="grid gap-1 py-2 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center sm:gap-4">
                {who(m.userId)}
                <span className="text-text-body">
                  {m.via === "pix" ? "Pix" : "cartão"} {m.plano}
                </span>
                <span className={m.active ? "text-play-primary" : "text-text-muted"}>{m.statusLabel}</span>
                <span className="text-text-muted">{m.nextBonusAt ? `bônus em ${fmt(m.nextBonusAt)}` : "sem bônus por vir"}</span>
                <span className="tabular-nums text-text-muted">{formatBrl(m.paidCents)} em {m.paidCount} pagamento{m.paidCount === 1 ? "" : "s"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
