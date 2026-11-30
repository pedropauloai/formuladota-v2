// Lê a auditoria de compras no banco (admin_compradores, migration 208) e junta o nome e a foto da conta
// de cada pessoa. Quem chama confere antes que é admin: a função só responde à chave de serviço.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap } from "@/lib/queries/identities";
import { CompradoresSchema, type PessoaVista } from "./modelo";

export async function lerCompradores(teste: boolean): Promise<PessoaVista[]> {
  const { data, error } = await createServiceClient().rpc("admin_compradores", { p_teste: teste });
  if (error) throw new Error(`ler as compras falhou: ${error.message}`);
  const lista = CompradoresSchema.parse(data);
  const ids = lista.map((c) => c.user_id).filter((id): id is string => !!id);
  const identidades = await getIdentityMap(await createClient(), ids);
  return lista.map((c) => {
    const conta = c.user_id ? identidades.get(c.user_id) : undefined;
    return { ...c, nomeVisto: conta?.name ?? c.nome ?? c.email ?? "Sem nome", avatarUrl: conta?.avatarUrl ?? null };
  });
}
