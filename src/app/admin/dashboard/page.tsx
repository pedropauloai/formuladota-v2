// /admin/dashboard: a visão geral do negócio de hoje no período escolhido. Receita da loja, cada serviço,
// o caminho de visita a pagamento, quem comprou, o que espera o PPA, a fila da party, as lives e a
// comunidade. Números somados no banco (migration 208); pedido de conta de admin não conta como venda.
// Fichas e planos antigos saíram: as ofertas estão desligadas. A fila competitiva só aparece com a flag.
// ?testes=1 troca os dados reais pelos de teste (os e2e).

import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { getIdentityMap } from "@/lib/queries/identities";
import { createClient } from "@/lib/supabase/server";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { lerMarcosAquisicao } from "@/lib/admin/painel/aquisicao";
import { lerFilaCompetitiva, lerPainel } from "@/lib/admin/painel/dados";
import { pendenciasDe } from "@/lib/admin/painel/pendencias";
import { PERIODOS, resolverPeriodo, type Periodo } from "@/lib/admin/painel/periodo";
import type { Vendas } from "@/lib/admin/painel/tipos";
import { plate, v2Page } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { FeatureFlagsPanel } from "./feature-flags-panel";
import { MarcosAquisicao } from "./marcos-aquisicao";
import { Bloco } from "./pecas";
import { ComunidadeBloco, FilaCompetitiva, FilaDaParty, Lives, ParaResolver } from "./secoes-operacao";
import { Compradores, Funil, PorServico, Receita, type CompradorTop } from "./secoes-vendas";

export const metadata = { title: "Visão geral | Admin FORMULADOTA" };
export const dynamic = "force-dynamic";

const POSTHOG = "https://us.posthog.com/project/497134";

type SearchParams = Promise<{ periodo?: string; testes?: string }>;

async function topCompradores(vendas: Vendas): Promise<CompradorTop[]> {
  const ids = vendas.top_compradores.map((c) => c.user_id).filter((id): id is string => !!id);
  const contas = await getIdentityMap(await createClient(), ids);
  return vendas.top_compradores.map((c) => {
    const conta = c.user_id ? contas.get(c.user_id) : undefined;
    return { chave: c.chave, nome: conta?.name ?? c.nome ?? "Sem nome", avatarUrl: conta?.avatarUrl ?? null, receitaCents: c.receita_cents, pedidos: c.pedidos };
  });
}

function AbasDoPeriodo({ periodo, teste }: { periodo: Periodo; teste: boolean }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Período">
      {PERIODOS.map((p) => (
        <Link
          key={p.chave}
          href={`/admin/dashboard?periodo=${p.chave}${teste ? "&testes=1" : ""}`}
          className={plate({ kind: "tab" })}
          aria-current={p.chave === periodo.chave ? "page" : undefined}
        >
          {p.rotulo}
        </Link>
      ))}
    </nav>
  );
}

export default async function AdminDashboardPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const params = await searchParams;
  const teste = params.testes === "1";
  const periodo = resolverPeriodo(params.periodo, new Date());
  const flags = await getFeatureFlags();
  const [painel, competitiva, marcos] = await Promise.all([
    lerPainel(periodo, teste),
    flags.fila_competitiva ? lerFilaCompetitiva(periodo) : Promise.resolve(null),
    lerMarcosAquisicao(periodo, teste),
  ]);
  const top = await topCompradores(painel.vendas);

  return (
    <div className={cn(v2Page, "mx-auto max-w-[2560px] space-y-5 overflow-x-clip p-4 md:p-6 xl:p-8")} data-painel={periodo.chave}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="font-display-condensed text-[2.5rem] uppercase leading-none tracking-wide text-text-display">Visão geral</h1>
          {teste && <span className={plate({ kind: "tag", tone: "gold" })}>Dados de teste</span>}
        </div>
        <AbasDoPeriodo periodo={periodo} teste={teste} />
      </header>

      <div className="grid gap-5 xl:grid-cols-12">
        <Receita vendas={painel.vendas} periodo={periodo} className="xl:col-span-8" />
        <div className="flex flex-col gap-5 xl:col-span-4">
          <ParaResolver itens={pendenciasDe(painel.operacao)} className="flex-1" />
          <FilaDaParty operacao={painel.operacao} />
        </div>
        <PorServico vendas={painel.vendas} className="xl:col-span-5" />
        <Funil vendas={painel.vendas} className="xl:col-span-4" />
        <Compradores vendas={painel.vendas} top={top} className="xl:col-span-3" />
        <Lives operacao={painel.operacao} className="xl:col-span-6" />
        <ComunidadeBloco comunidade={painel.comunidade} salaVoz={flags.sala_voz} className="xl:col-span-6" />
        {competitiva && <FilaCompetitiva partidas={competitiva.partidas} salas={competitiva.salas} className="xl:col-span-12" />}
      </div>

      <MarcosAquisicao marcos={marcos} />

      <Bloco titulo="Funcionalidades" id="funcionalidades" atalho={{ href: POSTHOG, texto: "PostHog", externo: true }}>
        <FeatureFlagsPanel initial={flags} />
      </Bloco>
    </div>
  );
}
