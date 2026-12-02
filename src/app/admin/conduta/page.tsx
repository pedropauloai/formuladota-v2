// /admin/conduta: a fila do PPA para a conduta da liga (spec em docs/conduta/spec.md). Denúncias e evidências por
// partida, com aplicar ou descartar; o extrato recente, com revogar; as regras. Instrumento de trabalho: sem pele de
// vitrine. Chave conduta_liga desligada esconde a página, inclusive do admin.

import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { lerExtratoRecente, lerPendencias } from "@/lib/conduta/admin";
import { lerConfig, lerDegraus, lerPalavras } from "@/lib/conduta/dados";
import { canaisDeTexto } from "@/lib/conduta/discord";
import { condutaEmTeste, condutaLigaOn } from "@/lib/conduta/flag";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";
import { ExtratoAdmin } from "./extrato-admin";
import { Pendencias } from "./pendencias";
import { Regras } from "./regras";

export const dynamic = "force-dynamic";

export default async function AdminCondutaPage() {
  // A página lê com a chave de serviço: confere o admin aqui também (o layout pode não rodar numa navegação parcial).
  await requireAdminPage();
  if (!(await condutaLigaOn())) notFound();
  const db = createServiceClient();
  const teste = condutaEmTeste();
  const [config, degraus, palavras] = await Promise.all([lerConfig(db), lerDegraus(db), lerPalavras(db)]);
  const [partidas, extrato, canais] = await Promise.all([
    lerPendencias(db, teste, config, degraus),
    lerExtratoRecente(db, teste),
    canaisDeTexto(serverEnv.DISCORD_BOT_TOKEN, serverEnv.DISCORD_GUILD_ID),
  ]);
  const pendentes = partidas.reduce((s, p) => s + p.jogadores.length, 0);
  return (
    <div className="space-y-10 p-6" data-admin-conduta={teste ? "teste" : "producao"}>
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-text-display">Conduta da liga</h1>
        {teste && <p className="text-sm text-text-muted">Servidor de teste: só jogadores de teste.</p>}
      </header>

      <section className="space-y-4" data-conduta-pendentes={pendentes}>
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Para decidir ({pendentes})</h2>
        <Pendencias partidas={partidas} degraus={degraus} />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Extrato recente</h2>
        <ExtratoAdmin linhas={extrato} />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Regras</h2>
        <Regras config={config} degraus={degraus} canais={canais} palavras={palavras} />
      </section>
    </div>
  );
}
