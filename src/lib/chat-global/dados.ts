// Leitura e escrita do chat global no banco (migration 300), sempre pela chave de serviço e depois de o servidor conferir
// a sessão: as funções do banco não abrem para o navegador. Converte o que o banco devolve nos tipos das regras puras.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { compilarLista, type ListaDePalavras } from "@/lib/conduta/palavras";
import { lerPalavras } from "@/lib/conduta/dados";
import { lerLinha, lerLinhas, type LinhaGlobal } from "./linha";
import type { Duracao, SilencioLinha } from "./regras";

export type Db = SupabaseClient<Database>;

// A lista de palavras muda pouco (o admin edita na conduta): esta instância do servidor guarda por 60 s.
const LISTA_MS = 60_000;
let listaGuardada: { em: number; lista: ListaDePalavras } | null = null;

export async function listaDePalavras(db: Db, agora = Date.now()): Promise<ListaDePalavras> {
  if (listaGuardada && agora - listaGuardada.em < LISTA_MS) return listaGuardada.lista;
  const lista = compilarLista(await lerPalavras(db));
  listaGuardada = { em: agora, lista };
  return lista;
}

export async function lerRecentes(db: Db, teste: boolean, limite = 50): Promise<LinhaGlobal[]> {
  const { data, error } = await db.rpc("chat_global_recentes", { p_is_test: teste, p_limite: limite });
  if (error) throw new Error(`ler o chat global: ${error.message}`);
  return lerLinhas(data);
}

/** Os silêncios ainda não tirados da pessoa (o vencido sai na regra pura, silencioAtivo). */
export async function lerSilenciosDe(db: Db, userId: string): Promise<SilencioLinha[]> {
  const { data, error } = await db.from("chat_global_silencios").select("ate, revogado_em").eq("user_id", userId).is("revogado_em", null);
  if (error) throw new Error(`ler o silêncio: ${error.message}`);
  return (data ?? []).map((s) => ({ ate: s.ate, revogadoEm: s.revogado_em }));
}

export type RecusaDoBanco = "tamanho" | "sem_conta" | "conta_bloqueada" | "silenciado" | "ritmo" | "repetida";
export type Gravacao = { ok: true; linha: LinhaGlobal } | { ok: false; motivo: RecusaDoBanco; ate?: string | null; esperaMs?: number };

const RECUSAS: readonly string[] = ["tamanho", "sem_conta", "conta_bloqueada", "silenciado", "ritmo", "repetida"];

function lerGravacao(data: Json): Gravacao {
  const r = (data ?? {}) as { ok?: boolean; motivo?: string; ate?: string | null; espera_ms?: number; linha?: unknown };
  if (r.ok) {
    const linha = lerLinha(r.linha);
    if (!linha) throw new Error("o banco devolveu uma linha fora do formato");
    return { ok: true, linha };
  }
  if (!r.motivo || !RECUSAS.includes(r.motivo)) throw new Error(`recusa desconhecida do banco: ${String(r.motivo)}`);
  return { ok: false, motivo: r.motivo as RecusaDoBanco, ate: r.ate ?? null, esperaMs: r.espera_ms };
}

/** Grava e publica no Broadcast; o banco confere a conta, o silêncio, o ritmo e a repetição dentro da trava da pessoa. */
export async function gravarMensagem(db: Db, autor: string, texto: string, chave: string, teste: boolean): Promise<Gravacao> {
  const { data, error } = await db.rpc("chat_global_enviar", { p_autor: autor, p_texto: texto, p_chave: chave, p_is_test: teste });
  if (error) throw new Error(`gravar a mensagem: ${error.message}`);
  return lerGravacao(data);
}

/** A mensagem barrada pela lista fica no registro (só os termos), no máximo uma vez por minuto por pessoa. */
export async function registrarBloqueio(db: Db, autor: string, termos: string[], teste: boolean): Promise<void> {
  const { error } = await db.rpc("chat_global_registrar_bloqueio", { p_autor: autor, p_termos: termos, p_is_test: teste });
  if (error) console.error("[chat-global] registrar o bloqueio:", error.message);
}

export type ResultadoDenuncia = "ok" | "mensagem_inexistente" | "propria" | "ja_denunciou" | "denuncias_demais";

export async function gravarDenuncia(db: Db, denunciante: string, mensagemId: number, motivo: string, detalhes: string): Promise<ResultadoDenuncia> {
  const { data, error } = await db.rpc("chat_global_denunciar", { p_denunciante: denunciante, p_mensagem: mensagemId, p_motivo: motivo, p_detalhes: detalhes });
  if (error) throw new Error(`gravar a denúncia: ${error.message}`);
  return data as ResultadoDenuncia;
}

/** A mensagem denunciada, para o aviso ao PPA (texto e autor). */
export async function lerMensagem(db: Db, id: number): Promise<{ autorId: string; texto: string; isTest: boolean } | null> {
  const { data } = await db.from("chat_global_mensagens").select("autor_id, texto, is_test").eq("id", id).maybeSingle();
  return data ? { autorId: data.autor_id, texto: data.texto, isTest: data.is_test } : null;
}

export async function apagarMensagem(db: Db, admin: string, id: number, motivo: string): Promise<boolean> {
  const { data, error } = await db.rpc("chat_global_apagar", { p_admin: admin, p_mensagem: id, p_motivo: motivo });
  if (error) throw new Error(`apagar a mensagem: ${error.message}`);
  return data === true;
}

export type ResultadoSilencio = { ok: true; ate: string | null } | { ok: false; motivo: "sem_conta" | "alvo_admin" | "mensagem_de_outro" };

export async function silenciar(
  db: Db,
  e: { admin: string; userId: string; duracao: Duracao; motivo: string; mensagemId: number | null; apagar: boolean; teste: boolean },
): Promise<ResultadoSilencio> {
  const { data, error } = await db.rpc("chat_global_silenciar", {
    p_admin: e.admin, p_user: e.userId, p_duracao: e.duracao, p_motivo: e.motivo, p_mensagem: e.mensagemId, p_apagar: e.apagar, p_is_test: e.teste,
  });
  if (error) throw new Error(`silenciar: ${error.message}`);
  const r = (data ?? {}) as { ok?: boolean; motivo?: string; ate?: string | null };
  if (r.ok) return { ok: true, ate: r.ate ?? null };
  return { ok: false, motivo: (r.motivo ?? "sem_conta") as "sem_conta" | "alvo_admin" | "mensagem_de_outro" };
}

export async function removerSilencio(db: Db, admin: string, silencioId: string): Promise<boolean> {
  const { data, error } = await db.rpc("chat_global_remover_silencio", { p_admin: admin, p_silencio: silencioId });
  if (error) throw new Error(`tirar o silêncio: ${error.message}`);
  return data === true;
}

export async function descartarDenuncia(db: Db, admin: string, denunciaId: string): Promise<boolean> {
  const { data, error } = await db.rpc("chat_global_descartar_denuncia", { p_admin: admin, p_denuncia: denunciaId });
  if (error) throw new Error(`descartar a denúncia: ${error.message}`);
  return data === true;
}

// ---------- Painel do admin (/admin/chat) ----------

export interface DenunciaAberta {
  id: string;
  mensagemId: number;
  /** A mensagem ainda está no chat (dá para apagar). */
  mensagemNoChat: boolean;
  autorId: string | null;
  denuncianteId: string | null;
  texto: string;
  motivo: string;
  detalhes: string;
  criadaEm: string;
}

export interface SilencioVigente {
  id: string;
  userId: string;
  duracao: string;
  ate: string | null;
  motivo: string;
  criadoPor: string | null;
  criadoEm: string;
}

export interface LinhaDoRegistro {
  id: number;
  acao: string;
  adminId: string | null;
  alvoId: string | null;
  texto: string | null;
  detalhe: Record<string, unknown>;
  criadaEm: string;
}

export interface PainelDoChat {
  denuncias: DenunciaAberta[];
  silencios: SilencioVigente[];
  registro: LinhaDoRegistro[];
}

export async function lerPainelAdmin(db: Db, teste: boolean, agora = Date.now()): Promise<PainelDoChat> {
  const [den, sil, reg] = await Promise.all([
    db.from("chat_global_denuncias").select("id, mensagem_id, autor_id, denunciante_id, texto, motivo, detalhes, criada_em").eq("status", "aberta").eq("is_test", teste).order("criada_em", { ascending: false }).limit(100),
    db.from("chat_global_silencios").select("id, user_id, duracao, ate, motivo, criado_por, criado_em").is("revogado_em", null).eq("is_test", teste).order("criado_em", { ascending: false }).limit(200),
    db.from("chat_global_moderacao").select("id, acao, admin_id, alvo_id, texto, detalhe, criada_em").eq("is_test", teste).order("id", { ascending: false }).limit(50),
  ]);
  for (const r of [den, sil, reg]) if (r.error) throw new Error(`ler o painel do chat: ${r.error.message}`);
  const ids = [...new Set((den.data ?? []).map((d) => d.mensagem_id))];
  const { data: noChat } = ids.length ? await db.from("chat_global_mensagens").select("id").in("id", ids) : { data: [] };
  const existe = new Set((noChat ?? []).map((m) => m.id));
  return {
    denuncias: (den.data ?? []).map((d) => ({
      id: d.id, mensagemId: d.mensagem_id, mensagemNoChat: existe.has(d.mensagem_id), autorId: d.autor_id, denuncianteId: d.denunciante_id,
      texto: d.texto, motivo: d.motivo, detalhes: d.detalhes, criadaEm: d.criada_em,
    })),
    // O vencido sai da lista; a linha fica no banco.
    silencios: (sil.data ?? [])
      .filter((s) => s.ate === null || Date.parse(s.ate) > agora)
      .map((s) => ({ id: s.id, userId: s.user_id, duracao: s.duracao, ate: s.ate, motivo: s.motivo, criadoPor: s.criado_por, criadoEm: s.criado_em })),
    registro: (reg.data ?? []).map((l) => ({
      id: l.id, acao: l.acao, adminId: l.admin_id, alvoId: l.alvo_id, texto: l.texto,
      detalhe: (l.detalhe && typeof l.detalhe === "object" && !Array.isArray(l.detalhe) ? l.detalhe : {}) as Record<string, unknown>, criadaEm: l.criada_em,
    })),
  };
}

/** A guarda do cron: 30 dias e as 5.000 mais novas de cada ambiente; o registro das barradas, 30 dias. */
export async function limparChatGlobal(db: Db): Promise<{ antigas: number; excesso: number; bloqueios: number }> {
  const { data, error } = await db.rpc("chat_global_limpar");
  if (error) throw new Error(`limpar o chat global: ${error.message}`);
  const r = (data ?? {}) as { antigas?: number; excesso?: number; bloqueios?: number };
  return { antigas: r.antigas ?? 0, excesso: r.excesso ?? 0, bloqueios: r.bloqueios ?? 0 };
}
