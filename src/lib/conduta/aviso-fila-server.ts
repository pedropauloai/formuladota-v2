// O aviso de fila quase cheia fora do banco: o cron posta no Discord os avisos que o gatilho da fila criou
// (migration 242), e a barra do site pergunta se há aviso valendo. Aviso de teste só no servidor de teste, e no
// canal de teste (CONDUTA_AVISO_CANAL_TESTE); o real, no canal escolhido no admin.

import "server-only";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";
import { avisoAindaVale, AVISO_VISIVEL_MS, mensagemAvisoFila } from "./aviso-fila";
import { lerConfig } from "./dados";
import { enviarAoCanal } from "./discord";
import { condutaEmTeste, condutaLigaOn, condutaLigaOnServico } from "./flag";

// Aviso que não saiu em 10 minutos já não chama ninguém a tempo: fica sem post.
const POSTAR_ATE_MS = 10 * 60_000;
// Tentativa que caiu no meio (rodada derrubada) volta a valer depois de 2 minutos.
const TENTATIVA_MS = 2 * 60_000;

export interface RodadaAviso {
  pulado?: string;
  postados: number;
  erros: string[];
}

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.formuladota.com.br";
}

export async function postarAvisosDaFila(agora = new Date()): Promise<RodadaAviso> {
  const rodada: RodadaAviso = { postados: 0, erros: [] };
  if (!(await condutaLigaOnServico())) return { ...rodada, pulado: "chave desligada" };
  const db = createServiceClient();
  const teste = condutaEmTeste();
  const config = await lerConfig(db);
  const canal = teste ? process.env.CONDUTA_AVISO_CANAL_TESTE?.trim() || null : config.canalAvisoId;
  const token = serverEnv.DISCORD_BOT_TOKEN;
  if (!canal) return { ...rodada, pulado: "sem canal do Discord escolhido" };
  if (!token) return { ...rodada, pulado: "sem DISCORD_BOT_TOKEN" };

  const { data: pendentes, error } = await db
    .from("liga_avisos_fila")
    .select("id, jogadores, total")
    .is("discord_postado_em", null)
    .eq("is_test", teste)
    .gt("criado_em", new Date(agora.getTime() - POSTAR_ATE_MS).toISOString())
    .order("criado_em", { ascending: true })
    .limit(5);
  if (error) throw new Error(`listar avisos da fila: ${error.message}`);

  for (const aviso of pendentes ?? []) {
    // Toma o aviso antes de postar: duas rodadas ao mesmo tempo não postam duas vezes.
    const velha = new Date(agora.getTime() - TENTATIVA_MS).toISOString();
    const { data: tomado } = await db
      .from("liga_avisos_fila")
      .update({ discord_tentando_desde: agora.toISOString() })
      .eq("id", aviso.id)
      .is("discord_postado_em", null)
      .or(`discord_tentando_desde.is.null,discord_tentando_desde.lt."${velha}"`)
      .select("id");
    if (!tomado?.length) continue;
    const texto = mensagemAvisoFila({ jogadores: aviso.jogadores, total: aviso.total, site: siteUrl(), teste });
    const envio = await enviarAoCanal(canal, texto, token);
    if (envio.ok) {
      await db.from("liga_avisos_fila").update({ discord_postado_em: new Date().toISOString(), discord_message_id: envio.id, discord_erro: null }).eq("id", aviso.id);
      rodada.postados += 1;
    } else {
      await db.from("liga_avisos_fila").update({ discord_erro: envio.erro.slice(0, 300) }).eq("id", aviso.id);
      rodada.erros.push(envio.erro);
    }
  }
  return rodada;
}

export interface AvisoAtivo {
  jogadores: number;
  total: number;
}

/** O aviso que a barra de cima mostra: recente e com a fila ainda entre o mínimo e a partida fechada. */
export async function avisoFilaAtivo(agora = new Date()): Promise<AvisoAtivo | null> {
  if (!(await condutaLigaOn())) return null;
  try {
    const db = createServiceClient();
    const { data: aviso } = await db
      .from("liga_avisos_fila")
      .select("regiao, total, criado_em")
      .eq("is_test", condutaEmTeste())
      .gt("criado_em", new Date(agora.getTime() - AVISO_VISIVEL_MS).toISOString())
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!aviso) return null;
    const { data: contagem } = await db.rpc("liga_fila_contagem", { p_regiao: aviso.regiao });
    const jogadores = contagem?.[0]?.jogadores ?? 0;
    const config = await lerConfig(db);
    const vale = avisoAindaVale({ criadoEm: new Date(aviso.criado_em), jogadoresAgora: jogadores, minimo: config.avisoFilaMinimo, total: aviso.total }, agora);
    return vale ? { jogadores, total: aviso.total } : null;
  } catch {
    // A barra nunca cai por causa do aviso.
    return null;
  }
}
