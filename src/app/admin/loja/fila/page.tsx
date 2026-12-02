// /admin/loja/fila: o Pedro opera a fila da party durante a live (abrir e encerrar a live, chamar,
// marcar quem jogou; joga quem está presente). O layout /admin barra quem não é admin.

import { getAdminQueue } from "@/lib/loja/fila/admin";
import { getMatchHistory } from "@/lib/loja/fila/admin-history";
import { readOffer } from "@/lib/loja/fila/server";
import { isTestMode } from "@/lib/mercadopago";
import { listPpaAccounts } from "@/lib/loja/ppa-accounts";
import { AdminQueuePanel } from "./panel";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { quantosNaFila } from "@/lib/analise/live-server";

/** Pedidos da análise na live esperando (o link da mesa); null com Minhas partidas desligada ou o banco fora. */
async function analisesNaFila(): Promise<number | null> {
  if (!(await minhasPartidasOn())) return null;
  return quantosNaFila().catch(() => null);
}

export const metadata = { title: "Fila da party | Admin FORMULADOTA" };
export const dynamic = "force-dynamic";

export default async function AdminFilaPage() {
  await requireAdminPage();
  // Sem o preço da loja, o Pix fora da loja só não sugere as partidas: a mesa abre do mesmo jeito.
  const [data, history, accounts, offer, analises] = await Promise.all([
    getAdminQueue(),
    getMatchHistory(isTestMode()),
    listPpaAccounts().catch(() => []),
    readOffer().catch(() => null),
    analisesNaFila(),
  ]);
  return <AdminQueuePanel data={data} history={history} accounts={accounts} offer={offer} analises={analises} />;
}
