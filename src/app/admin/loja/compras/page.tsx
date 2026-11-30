// /admin/loja/compras: a auditoria de quem comprou. Uma linha por pessoa com o que pagou, as partidas
// compradas, jogadas e em aberto, e, aberta, todos os pedidos e o extrato da party; ou todos os pedidos,
// com o status e o código do pagamento no Mercado Pago. Somado no banco (migration 208).
// ?testes=1 troca os dados reais pelos de teste (os e2e); ?aba=pedidos&status=pendente abre filtrado.

import { requireAdminPage } from "@/lib/auth/admin-page";
import { lerCompradores } from "@/lib/admin/compras/dados";
import { statusDaUrl } from "@/lib/admin/compras/modelo";
import { plate, v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { Auditoria } from "./auditoria";

export const metadata = { title: "Compras | Admin FORMULADOTA" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ testes?: string; aba?: string; status?: string; busca?: string }>;

export default async function ComprasPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const params = await searchParams;
  const teste = params.testes === "1";
  const pessoas = await lerCompradores(teste);
  const inicial = {
    aba: params.aba === "pedidos" ? ("pedidos" as const) : ("pessoas" as const),
    status: statusDaUrl(params.status),
    busca: typeof params.busca === "string" ? params.busca.slice(0, 120) : "",
  };
  return (
    <div className={cn(v2Page, "mx-auto max-w-[2560px] space-y-5 overflow-x-clip p-4 md:p-6 xl:p-8")} data-compras>
      <header className="flex items-center gap-3">
        <h1 className="font-display-condensed text-[2.5rem] uppercase leading-none tracking-wide text-text-display">Compras</h1>
        {teste && <span className={plate({ kind: "tag", tone: "gold" })}>Dados de teste</span>}
      </header>
      <Auditoria pessoas={pessoas} teste={teste} inicial={inicial} />
    </div>
  );
}
