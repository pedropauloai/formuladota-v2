// Lê a auditoria de compras no banco (admin_compradores, migration 208) e junta o nome e a foto da conta
// de cada pessoa e, no Pix fora da loja, a origem e a observação gravadas no pedido. Quem chama confere
// antes que é admin: a função só responde à chave de serviço.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap } from "@/lib/queries/identities";
import { PIX_FORA, pixForaInfo, type PixForaInfo } from "@/lib/loja/pix-fora";
import { CompradoresSchema, type Comprador, type PessoaVista } from "./modelo";

/** De onde veio cada Pix fora da loja: admin_compradores não traz o details do pedido. */
async function lerPixFora(compradores: Comprador[]): Promise<Map<string, PixForaInfo>> {
  const ids = compradores.flatMap((c) => c.lista.filter((o) => o.metodo === PIX_FORA).map((o) => o.id));
  if (ids.length === 0) return new Map();
  const { data, error } = await createServiceClient().from("store_orders").select("id, details").in("id", ids);
  if (error) throw new Error(`ler os Pix fora da loja falhou: ${error.message}`);
  return new Map((data ?? []).map((o) => [o.id, pixForaInfo(o.details)]));
}

export async function lerCompradores(teste: boolean): Promise<PessoaVista[]> {
  const { data, error } = await createServiceClient().rpc("admin_compradores", { p_teste: teste });
  if (error) throw new Error(`ler as compras falhou: ${error.message}`);
  const lista = CompradoresSchema.parse(data);
  const ids = lista.map((c) => c.user_id).filter((id): id is string => !!id);
  const [identidades, pixFora] = await Promise.all([getIdentityMap(await createClient(), ids), lerPixFora(lista)]);
  return lista.map((c) => {
    const conta = c.user_id ? identidades.get(c.user_id) : undefined;
    const pedidos = c.lista.map((o) => ({ ...o, pixFora: o.metodo === PIX_FORA ? (pixFora.get(o.id) ?? pixForaInfo(null)) : null }));
    return { ...c, lista: pedidos, nomeVisto: conta?.name ?? c.nome ?? c.email ?? "Sem nome", avatarUrl: conta?.avatarUrl ?? null };
  });
}
