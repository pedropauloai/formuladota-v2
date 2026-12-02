"use server";

// Decisões do PPA na fila da conduta (spec em docs/conduta/spec.md): aplicar ou descartar a punição de um jogador
// numa partida, revogar uma punição e mudar as regras. Confere o admin e a chave aqui; grava pela chave de serviço,
// nas funções do banco que validam a decisão contra a escada (migration 240).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAdmin, requireAdmin } from "@/app/admin/pros/admin-gate";
import { contagemAtual } from "@/lib/conduta/admin";
import { lerConfig, lerDegraus, lerPalavras } from "@/lib/conduta/dados";
import { decisaoDoDegrau } from "@/lib/conduta/degraus";
import { condutaLigaOn } from "@/lib/conduta/flag";
import { normalizarTexto } from "@/lib/conduta/palavras";
import { MOTIVOS, PUNICOES } from "@/lib/conduta/regras";
import { createServiceClient } from "@/lib/supabase/service";

export type Resultado = { ok: true } | { ok: false; erro: string };

const CAMINHO = "/admin/conduta";

async function portao(): Promise<{ ok: true; adminId: string } | { ok: false; erro: string }> {
  const g = await requireAdmin();
  if (!g.ok) return { ok: false, erro: g.error };
  if (!(await condutaLigaOn())) return { ok: false, erro: "A conduta da liga está desligada." };
  return { ok: true, adminId: g.adminId };
}

const Aplicar = z.object({
  lobbyId: z.string().uuid(),
  userId: z.string().uuid(),
  motivo: z.enum(MOTIVOS),
  degrau: z.number().int().min(1).max(10),
  observacao: z.string().trim().max(500).default(""),
});

export async function aplicarPunicao(entrada: z.input<typeof Aplicar>): Promise<Resultado> {
  const g = await portao();
  if (!g.ok) return g;
  const dados = Aplicar.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Decisão inválida." };
  const db = createServiceClient();
  const [config, degraus] = await Promise.all([lerConfig(db), lerDegraus(db)]);
  const degrau = degraus.find((d) => d.degrau === dados.data.degrau);
  if (!degrau) return { ok: false, erro: "Esse degrau não existe nas regras." };
  const agora = new Date();
  const decisao = decisaoDoDegrau(degrau, config, agora, await contagemAtual(db, dados.data.userId, config, agora));
  const { error } = await db.rpc("conduta_aplicar_admin", {
    p_lobby: dados.data.lobbyId,
    p_user: dados.data.userId,
    p_decisao: { motivo: dados.data.motivo, ...decisao, ate: decisao.ate?.toISOString() ?? null },
    p_admin: g.adminId,
    p_observacao: dados.data.observacao,
  });
  if (error) {
    console.error("[conduta/aplicar]", error.message);
    return { ok: false, erro: error.message.includes("conduta_conflito") ? "O histórico do jogador mudou. Recarregue a página." : "Não deu para aplicar." };
  }
  revalidatePath(CAMINHO);
  return { ok: true };
}

const Par = z.object({ lobbyId: z.string().uuid(), userId: z.string().uuid() });

export async function descartarPendencia(entrada: z.input<typeof Par>): Promise<Resultado> {
  const g = await portao();
  if (!g.ok) return g;
  const dados = Par.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Pendência inválida." };
  const { error } = await createServiceClient().rpc("conduta_descartar", { p_lobby: dados.data.lobbyId, p_user: dados.data.userId, p_admin: g.adminId });
  if (error) {
    console.error("[conduta/descartar]", error.message);
    return { ok: false, erro: "Não deu para descartar." };
  }
  revalidatePath(CAMINHO);
  return { ok: true };
}

const Revogar = z.object({ extratoId: z.string().uuid(), userId: z.string().uuid().nullable(), motivo: z.string().trim().min(3, "Diga o motivo.").max(500) });

export async function revogarPunicao(entrada: z.input<typeof Revogar>): Promise<Resultado> {
  const g = await portao();
  if (!g.ok) return g;
  const dados = Revogar.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: dados.error.issues[0]?.message ?? "Revogação inválida." };
  const { data, error } = await createServiceClient().rpc("conduta_revogar", { p_extrato: dados.data.extratoId, p_admin: g.adminId, p_motivo: dados.data.motivo });
  if (error || data !== true) return { ok: false, erro: "Não deu para revogar (já estava revogada?)." };
  await logAdmin({ adminId: g.adminId, targetUserId: dados.data.userId, action: "conduta_revogar", reason: dados.data.motivo, payload: { extrato_id: dados.data.extratoId } });
  revalidatePath(CAMINHO);
  return { ok: true };
}

const Degrau = z
  .object({ punicao: z.enum(PUNICOES), partidas: z.number().int().min(1).max(100).nullable(), dias: z.number().int().min(1).max(3650).nullable() })
  .transform((d) => ({
    punicao: d.punicao,
    partidas: d.punicao === "baixa_prioridade" ? d.partidas : null,
    dias: d.punicao === "suspensao" ? d.dias : null,
  }))
  .refine((d) => (d.punicao !== "baixa_prioridade" || d.partidas !== null) && (d.punicao !== "suspensao" || d.dias !== null), "Baixa prioridade pede as partidas; suspensão pede os dias.");

const Inicial = z.number().int().min(1).max(10);

const Regras = z.object({
  degraus: z.array(Degrau).min(1).max(10),
  janelaDegrausDias: z.number().int().min(1).max(3650),
  toleranciaDias: z.number().int().min(0).max(365),
  toleranciaAbandonoClicado: z.boolean(),
  desconexaoMinimaSegundos: z.number().int().min(1).max(3600),
  vendaItensMinima: z.number().int().min(1).max(1_000_000),
  denunciaJanelaHoras: z.number().int().min(1).max(720),
  baixaPrioridadeTetoDias: z.number().int().min(1).max(365).nullable(),
  avisoFilaMinimo: z.number().int().min(2).max(9),
  avisoFilaIntervaloMinutos: z.number().int().min(1).max(1440),
  canalAvisoId: z.string().regex(/^\d{5,25}$/).nullable(),
  degrauInicialAbandonoClicado: Inicial,
  degrauInicialAfk: Inicial,
  degrauInicialAbandonoQueda: Inicial,
}).refine(
  (r) => Math.max(r.degrauInicialAbandonoClicado, r.degrauInicialAfk, r.degrauInicialAbandonoQueda) <= r.degraus.length,
  "O degrau inicial tem de existir na escada."
);

export async function salvarRegras(entrada: z.input<typeof Regras>): Promise<Resultado> {
  const g = await portao();
  if (!g.ok) return g;
  const dados = Regras.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: dados.error.issues[0]?.message ?? "Regras inválidas." };
  const r = dados.data;
  const db = createServiceClient();
  const antes = { config: await lerConfig(db), degraus: await lerDegraus(db) };
  const { error: e1 } = await db
    .from("conduta_config")
    .update({
      janela_degraus_dias: r.janelaDegrausDias,
      tolerancia_dias: r.toleranciaDias,
      tolerancia_abandono_clicado: r.toleranciaAbandonoClicado,
      desconexao_minima_segundos: r.desconexaoMinimaSegundos,
      venda_itens_minima: r.vendaItensMinima,
      denuncia_janela_horas: r.denunciaJanelaHoras,
      baixa_prioridade_teto_dias: r.baixaPrioridadeTetoDias,
      aviso_fila_minimo: r.avisoFilaMinimo,
      aviso_fila_intervalo_minutos: r.avisoFilaIntervaloMinutos,
      aviso_fila_canal_id: r.canalAvisoId,
      degrau_inicial_abandono_clicado: r.degrauInicialAbandonoClicado,
      degrau_inicial_afk: r.degrauInicialAfk,
      degrau_inicial_abandono_queda: r.degrauInicialAbandonoQueda,
      atualizado_em: new Date().toISOString(),
      atualizado_por: g.adminId,
    })
    .eq("id", 1);
  if (e1) return { ok: false, erro: `Configuração recusada: ${e1.message}` };
  // Grava a escada nova antes de tirar os degraus que sobraram: a tabela nunca fica vazia no meio.
  const { error: e2 } = await db.from("conduta_degraus").upsert(r.degraus.map((d, i) => ({ degrau: i + 1, ...d })), { onConflict: "degrau" });
  if (e2) return { ok: false, erro: `Degraus recusados: ${e2.message}` };
  await db.from("conduta_degraus").delete().gt("degrau", r.degraus.length);
  await logAdmin({ adminId: g.adminId, targetUserId: null, action: "conduta_regras", reason: "regras da conduta da liga", payload: { antes, depois: r } });
  revalidatePath(CAMINHO);
  return { ok: true };
}

export async function salvarPalavras(texto: string): Promise<Resultado> {
  const g = await portao();
  if (!g.ok) return g;
  if (texto.length > 20_000) return { ok: false, erro: "Lista grande demais." };
  const novas = [...new Set(texto.split(/\r?\n/).map(normalizarTexto).filter((t) => t.length >= 2 && t.length <= 60))];
  const db = createServiceClient();
  const atuais = await lerPalavras(db);
  const sair = atuais.filter((t) => !novas.includes(t));
  const entrar = novas.filter((t) => !atuais.includes(t));
  if (entrar.length) {
    const { error } = await db.from("conduta_palavras").insert(entrar.map((termo) => ({ termo, criada_por: g.adminId })));
    if (error) return { ok: false, erro: `Palavras recusadas: ${error.message}` };
  }
  if (sair.length) await db.from("conduta_palavras").delete().in("termo", sair);
  await logAdmin({ adminId: g.adminId, targetUserId: null, action: "conduta_palavras", reason: "lista de palavras do chat", payload: { entraram: entrar, sairam: sair } });
  revalidatePath(CAMINHO);
  return { ok: true };
}
