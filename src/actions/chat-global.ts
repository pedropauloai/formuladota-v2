"use server";

// Ações do chat global (spec docs/comunicacao/chat-global.md). Cada uma confere aqui a chave e a sessão (e o admin, nas
// de moderação) e grava pela chave de serviço, nas funções do banco que conferem de novo (migration 300). Visitante lê.

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/app/admin/pros/admin-gate";
import { sendOpsAlert } from "@/lib/cron/alert";
import { getCurrentUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { chatGlobalEmTeste, chatGlobalOn } from "@/lib/chat-global/flag";
import { DURACOES, MOTIVOS_DENUNCIA, TEXTO_MAX, decidirEnvio, silencioAtivo, type MotivoDenuncia } from "@/lib/chat-global/regras";
import type { LinhaGlobal } from "@/lib/chat-global/linha";
import {
  apagarMensagem, descartarDenuncia, gravarDenuncia, gravarMensagem, lerMensagem, lerRecentes, lerSilenciosDe, listaDePalavras,
  registrarBloqueio, removerSilencio, silenciar, type Db,
} from "@/lib/chat-global/dados";

export interface EstadoChatGlobal {
  linhas: LinhaGlobal[];
  /** O silêncio da própria pessoa (ate nulo = para sempre), ou null. */
  silencio: { ate: string | null } | null;
}

/** As últimas mensagens e, para quem está logado, o próprio silêncio. Visitante também lê. */
export async function lerChatGlobal(): Promise<{ ok: true; estado: EstadoChatGlobal } | { ok: false }> {
  if (!(await chatGlobalOn())) return { ok: false };
  try {
    const db = createServiceClient();
    const user = await getCurrentUser();
    const [linhas, silencios] = await Promise.all([lerRecentes(db, chatGlobalEmTeste()), user ? lerSilenciosDe(db, user.id) : Promise.resolve([])]);
    return { ok: true, estado: { linhas, silencio: silencioAtivo(silencios, Date.now()) } };
  } catch (err) {
    console.error("[chat-global/ler]", err instanceof Error ? err.message : err);
    return { ok: false };
  }
}

export type MotivoRecusa = "desligado" | "sem_login" | "vazia" | "longa" | "palavra" | "silenciado" | "ritmo" | "repetida" | "conta_bloqueada" | "erro";
export type RespostaEnvio = { ok: true; linha: LinhaGlobal } | { ok: false; motivo: MotivoRecusa; ate?: string | null; esperaMs?: number };

const Envio = z.object({ texto: z.string().max(TEXTO_MAX * 8) });

/** Manda: a lista de palavras barra aqui (e fica no registro); o banco confere a conta, o silêncio, o ritmo e a repetição. */
export async function enviarChatGlobal(entrada: z.input<typeof Envio>): Promise<RespostaEnvio> {
  if (!(await chatGlobalOn())) return { ok: false, motivo: "desligado" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, motivo: "sem_login" };
  const dados = Envio.safeParse(entrada);
  if (!dados.success) return { ok: false, motivo: "longa" };
  const teste = chatGlobalEmTeste();
  try {
    const db = createServiceClient();
    const decisao = decidirEnvio({ texto: dados.data.texto, agora: Date.now(), lista: await listaDePalavras(db) });
    if (!decisao.ok) {
      if (decisao.motivo === "palavra") await registrarBloqueio(db, user.id, decisao.termos ?? [], teste);
      return { ok: false, motivo: decisao.motivo };
    }
    const g = await gravarMensagem(db, user.id, decisao.texto, decisao.chave, teste);
    if (g.ok) return g;
    const motivo: MotivoRecusa = g.motivo === "tamanho" ? "longa" : g.motivo === "sem_conta" ? "erro" : g.motivo;
    return { ok: false, motivo, ate: g.ate, esperaMs: g.esperaMs };
  } catch (err) {
    console.error("[chat-global/enviar]", err instanceof Error ? err.message : err);
    return { ok: false, motivo: "erro" };
  }
}

const Denuncia = z.object({
  mensagemId: z.number().int().positive(),
  motivo: z.enum(MOTIVOS_DENUNCIA),
  detalhes: z.string().trim().max(500).default(""),
});

export type RespostaDenuncia = { ok: true } | { ok: false; code: string };

export async function denunciarChatGlobal(entrada: z.input<typeof Denuncia>): Promise<RespostaDenuncia> {
  if (!(await chatGlobalOn())) return { ok: false, code: "desligado" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "sem_login" };
  const dados = Denuncia.safeParse(entrada);
  if (!dados.success) return { ok: false, code: "invalida" };
  try {
    const db = createServiceClient();
    const mensagem = await lerMensagem(db, dados.data.mensagemId);
    const r = await gravarDenuncia(db, user.id, dados.data.mensagemId, dados.data.motivo, dados.data.detalhes);
    if (r !== "ok") return { ok: false, code: r };
    if (mensagem) after(() => avisarDenuncia(db, user.id, mensagem, dados.data.motivo, dados.data.detalhes));
    return { ok: true };
  } catch (err) {
    console.error("[chat-global/denunciar]", err instanceof Error ? err.message : err);
    return { ok: false, code: "erro" };
  }
}

const MOTIVO_TEXTO: Record<MotivoDenuncia, string> = {
  assedio: "assédio ou ofensa",
  conteudo_sexual: "conteúdo sexual",
  menor_em_risco: "criança ou adolescente em risco",
  ameaca: "ameaça ou violência",
  discriminacao: "discriminação",
  spam: "spam",
  outro: "outro motivo",
};
const GRAVES = new Set<MotivoDenuncia>(["conteudo_sexual", "menor_em_risco", "ameaca"]);
const semMencao = (texto: string, max: number) => texto.replace(/[`@]/g, "'").slice(0, max);

/** O aviso no canal privado do PPA no Discord, como a denúncia da sala; o teste vai ao canal de teste. */
async function avisarDenuncia(db: Db, denuncianteId: string, m: { autorId: string; texto: string; isTest: boolean }, motivo: MotivoDenuncia, detalhes: string): Promise<void> {
  const { data } = await db.from("public_player_identities").select("id, username").in("id", [denuncianteId, m.autorId]);
  const nome = (id: string) => data?.find((p) => p.id === id)?.username ?? "jogador";
  const grave = GRAVES.has(motivo) ? "DENÚNCIA GRAVE. " : "";
  const detalhe = detalhes ? ` Detalhe: "${semMencao(detalhes, 200)}".` : "";
  await sendOpsAlert(
    `${m.isTest ? "[TESTE] " : ""}${grave}Chat global: ${nome(denuncianteId)} denunciou ${nome(m.autorId)} por ${MOTIVO_TEXTO[motivo]}. Mensagem: "${semMencao(m.texto, 200)}".${detalhe} Veja em /admin/chat.`,
    !m.isTest,
    m.isTest,
  );
}

// ---------- Moderação (admin) ----------

export type RespostaAdmin = { ok: true } | { ok: false; erro: string };

async function portaoAdmin(): Promise<{ ok: true; adminId: string } | { ok: false; erro: string }> {
  const g = await requireAdmin();
  if (!g.ok) return { ok: false, erro: g.error };
  if (!(await chatGlobalOn())) return { ok: false, erro: "O chat global está desligado." };
  return { ok: true, adminId: g.adminId };
}

const Apagar = z.object({ mensagemId: z.number().int().positive(), motivo: z.string().trim().max(300).default("") });

export async function apagarChatGlobal(entrada: z.input<typeof Apagar>): Promise<RespostaAdmin> {
  const g = await portaoAdmin();
  if (!g.ok) return g;
  const dados = Apagar.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Mensagem inválida." };
  try {
    const apagou = await apagarMensagem(createServiceClient(), g.adminId, dados.data.mensagemId, dados.data.motivo);
    revalidatePath("/admin/chat");
    return apagou ? { ok: true } : { ok: false, erro: "A mensagem já tinha saído." };
  } catch (err) {
    console.error("[chat-global/apagar]", err instanceof Error ? err.message : err);
    return { ok: false, erro: "Não deu para apagar." };
  }
}

const Silenciar = z.object({
  userId: z.string().uuid(),
  duracao: z.enum(DURACOES),
  motivo: z.string().trim().max(300).default(""),
  mensagemId: z.number().int().positive().nullable().default(null),
  apagar: z.boolean().default(false),
});

const SILENCIO_ERRO = { sem_conta: "Essa conta não existe mais.", alvo_admin: "Admin não é silenciado.", mensagem_de_outro: "A mensagem é de outra pessoa." } as const;

export async function silenciarChatGlobal(entrada: z.input<typeof Silenciar>): Promise<RespostaAdmin> {
  const g = await portaoAdmin();
  if (!g.ok) return g;
  const dados = Silenciar.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Escolha por quanto tempo." };
  try {
    const r = await silenciar(createServiceClient(), { admin: g.adminId, ...dados.data, teste: chatGlobalEmTeste() });
    revalidatePath("/admin/chat");
    return r.ok ? { ok: true } : { ok: false, erro: SILENCIO_ERRO[r.motivo] };
  } catch (err) {
    console.error("[chat-global/silenciar]", err instanceof Error ? err.message : err);
    return { ok: false, erro: "Não deu para silenciar." };
  }
}

const PorId = z.object({ id: z.string().uuid() });

export async function removerSilencioChatGlobal(entrada: z.input<typeof PorId>): Promise<RespostaAdmin> {
  const g = await portaoAdmin();
  if (!g.ok) return g;
  const dados = PorId.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Silêncio inválido." };
  try {
    const tirou = await removerSilencio(createServiceClient(), g.adminId, dados.data.id);
    revalidatePath("/admin/chat");
    return tirou ? { ok: true } : { ok: false, erro: "Esse silêncio já tinha acabado." };
  } catch (err) {
    console.error("[chat-global/remover-silencio]", err instanceof Error ? err.message : err);
    return { ok: false, erro: "Não deu para tirar o silêncio." };
  }
}

export async function descartarDenunciaChatGlobal(entrada: z.input<typeof PorId>): Promise<RespostaAdmin> {
  const g = await portaoAdmin();
  if (!g.ok) return g;
  const dados = PorId.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: "Denúncia inválida." };
  try {
    const descartou = await descartarDenuncia(createServiceClient(), g.adminId, dados.data.id);
    revalidatePath("/admin/chat");
    return descartou ? { ok: true } : { ok: false, erro: "Essa denúncia já foi resolvida." };
  } catch (err) {
    console.error("[chat-global/descartar]", err instanceof Error ? err.message : err);
    return { ok: false, erro: "Não deu para descartar." };
  }
}
