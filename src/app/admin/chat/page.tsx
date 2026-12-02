// /admin/chat: a moderação do chat global (spec em docs/comunicacao/chat-global.md). Denúncias abertas, com apagar,
// silenciar e descartar; quem está silenciado agora, com tirar o silêncio; o registro recente de tudo. Instrumento de
// trabalho: sem pele de vitrine. Chave chat_global desligada esconde a página, inclusive do admin.

import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { chatGlobalEmTeste, chatGlobalOn } from "@/lib/chat-global/flag";
import { lerPainelAdmin } from "@/lib/chat-global/dados";
import { getIdentityMap } from "@/lib/queries/identities";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { PainelChatGlobal, type Pessoa } from "./painel";

export const dynamic = "force-dynamic";

export default async function AdminChatPage() {
  // A página lê com a chave de serviço: confere o admin aqui também (o layout pode não rodar numa navegação parcial).
  await requireAdminPage();
  if (!(await chatGlobalOn())) notFound();
  const teste = chatGlobalEmTeste();
  const painel = await lerPainelAdmin(createServiceClient(), teste);
  const ids = [
    ...painel.denuncias.flatMap((d) => [d.autorId, d.denuncianteId]),
    ...painel.silencios.flatMap((s) => [s.userId, s.criadoPor]),
    ...painel.registro.flatMap((l) => [l.adminId, l.alvoId]),
  ].filter((id): id is string => !!id);
  const identidades = await getIdentityMap(await createClient(), ids);
  const pessoas: Record<string, Pessoa> = {};
  for (const [id, i] of identidades) pessoas[id] = { nome: i.name, avatarUrl: i.avatarUrl };
  return (
    <div className="space-y-10 p-6" data-admin-chat={teste ? "teste" : "producao"}>
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-text-display">Chat global</h1>
        {teste && <p className="text-sm text-text-muted">Servidor de teste: só mensagens de teste.</p>}
      </header>
      <PainelChatGlobal painel={painel} pessoas={pessoas} />
    </div>
  );
}
