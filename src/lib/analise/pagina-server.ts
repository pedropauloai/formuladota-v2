// O que Minhas partidas e o relatório leem: o acesso (chave, login, Battlepass, Steam e o relatório grátis) e as
// partidas da pessoa (as ranked importadas, lidas com a sessão dela pela RLS, e as dos lobbies do site), com a
// tendência. A visita nunca chama a OpenDota: quem busca é a ação da página e o cron.

import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { getAssignedPositionsByDotaMatchId } from "@/lib/queries/assigned-roles";
import { ANALISE } from "./config";
import { estadoDeAcesso, type EstadoAcesso } from "./acesso";
import { minhasPartidasOn } from "./flag";
import { partidaDaLigaPorId } from "./fonte-server";
import { contaDaSteam } from "./plano";
import { indiceDoSlot, resumoDaPartida, type ResumoPartida } from "./resumo";
import { tendenciaDe, type Tendencia } from "./tendencia";

export interface Acesso {
  estado: EstadoAcesso;
  userId: string | null;
  accountId: number | null;
}

/** O acesso de quem está vendo (uma vez por requisição). */
export const acessoDe = cache(async (userId: string | null): Promise<Acesso> => {
  const chave = await minhasPartidasOn();
  if (!chave || !userId) return { estado: estadoDeAcesso({ chave, logado: !!userId, assinante: false, temSteam: false, relatorios: 0, temGratis: false }), userId, accountId: null };
  const supabase = createServiceClient();
  const [assinante, { data: steam }, { data: relatorios }] = await Promise.all([
    hasActiveBattlepass(userId),
    supabase.from("steam_links").select("steam_id_64").eq("user_id", userId).maybeSingle(),
    supabase.from("relatorios_partida").select("gratis").eq("user_id", userId).limit(50),
  ]);
  const accountId = steam?.steam_id_64 ? contaDaSteam(steam.steam_id_64) : null;
  const lista = relatorios ?? [];
  const estado = estadoDeAcesso({ chave, logado: true, assinante, temSteam: accountId !== null, relatorios: lista.length, temGratis: lista.some((r) => r.gratis) });
  return { estado, userId, accountId };
});

export interface PartidaDaLista extends ResumoPartida {
  fonte: "ranked" | "liga";
  /** A ranked ainda sem o JSON da OpenDota (o placar e o relatório esperam). */
  pendente: boolean;
}

async function rankedDaPessoa(userId: string): Promise<PartidaDaLista[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("minhas_partidas").select("*").eq("user_id", userId).order("inicio", { ascending: false }).limit(50);
  if (error) throw new Error(`ler minhas partidas falhou: ${error.message}`);
  const ids = (data ?? []).map((r) => Number(r.dota_match_id));
  const { data: guardadas } = ids.length > 0 ? await createServiceClient().from("ranked_partidas").select("dota_match_id, storage_path").in("dota_match_id", ids) : { data: [] };
  const comArquivo = new Set((guardadas ?? []).filter((g) => g.storage_path).map((g) => Number(g.dota_match_id)));
  return (data ?? []).map((r) => ({
    fonte: "ranked" as const,
    pendente: !comArquivo.has(Number(r.dota_match_id)),
    dotaMatchId: Number(r.dota_match_id),
    accountId: Number(r.account_id),
    playerSlot: r.player_slot,
    heroId: r.hero_id,
    vitoria: r.vitoria,
    inicio: r.inicio,
    duracaoS: r.duracao_s,
    abates: r.abates,
    mortes: r.mortes,
    assistencias: r.assistencias,
    lastHits: r.last_hits,
    gpm: r.gpm,
    xpm: r.xpm,
    patrimonio: r.patrimonio,
    posicao: r.posicao,
    funcao: r.funcao === "core" || r.funcao === "suporte" ? r.funcao : null,
    nota: r.nota,
    analisada: r.analisada,
  }));
}

/** As partidas da pessoa nos lobbies do site (até 20), resumidas da mesma forma que a ranked. */
async function ligaDaPessoa(userId: string): Promise<PartidaDaLista[]> {
  const supabase = createServiceClient();
  const { data: minhas } = await supabase.from("match_players").select("match_id").eq("user_id", userId).limit(ANALISE.listaLimite);
  const matchIds = [...new Set((minhas ?? []).map((m) => m.match_id))];
  if (matchIds.length === 0) return [];
  const { data: detalhes } = await supabase.from("match_details").select("match_id, dota_match_id").in("match_id", matchIds);
  const ids = (detalhes ?? []).map((d) => Number(d.dota_match_id)).filter((id) => Number.isFinite(id) && id > 0);
  const partidas = await Promise.all(ids.map(async (id): Promise<PartidaDaLista | null> => {
    const liga = await partidaDaLigaPorId(id);
    const minha = liga?.linhas.find((l) => l.user_id === userId);
    const index = liga && minha ? indiceDoSlot(liga.match, minha.player_slot) : null;
    if (!liga || index === null) return null;
    const posicaoAtribuida = (await getAssignedPositionsByDotaMatchId(supabase, String(id))).get(userId) ?? null;
    return { ...resumoDaPartida(liga.match, index, { accountId: null, posicaoAtribuida }), fonte: "liga" as const, pendente: false };
  }));
  return partidas.filter((p): p is PartidaDaLista => p !== null);
}

export interface DadosDaPagina {
  partidas: PartidaDaLista[];
  tendencia: Tendencia;
  /** As partidas que já têm o relatório guardado. */
  comRelatorio: Set<number>;
  /** A última lista que voltou da OpenDota; null antes da primeira. */
  listaEm: string | null;
  /** A última lista falhou (a OpenDota fora ou o perfil privado). */
  erroDaLista: string | null;
  /** A lista passou de 10 minutos ou há ranked chegando: a página chama a atualização na hora. */
  precisaAtualizar: boolean;
}

export async function dadosDaPagina(userId: string, now = new Date()): Promise<DadosDaPagina> {
  const supabase = createServiceClient();
  const [ranked, liga, { data: relatorios }, { data: conta }] = await Promise.all([
    rankedDaPessoa(userId),
    ligaDaPessoa(userId).catch((err: unknown) => {
      console.error("[minhas-partidas] lobbies do site:", err instanceof Error ? err.message : err);
      return [] as PartidaDaLista[];
    }),
    supabase.from("relatorios_partida").select("dota_match_id").eq("user_id", userId),
    supabase.from("minhas_partidas_conta").select("list_ok_at, ultimo_erro").eq("user_id", userId).maybeSingle(),
  ]);
  const partidas = [...ranked, ...liga].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
  const tendencia = tendenciaDe(
    partidas.map((p) => ({ id: String(p.dotaMatchId), fonte: p.fonte, heroiId: p.heroId, vitoria: p.vitoria, inicio: p.inicio, gpm: p.gpm, xpm: p.xpm, nota: p.nota, posicao: p.posicao }))
  );
  const listaEm = conta?.list_ok_at ?? null;
  const vencida = !listaEm || now.getTime() - Date.parse(listaEm) >= ANALISE.listaPaginaMs;
  return {
    partidas,
    tendencia,
    comRelatorio: new Set((relatorios ?? []).map((r) => Number(r.dota_match_id))),
    listaEm,
    erroDaLista: conta?.ultimo_erro ?? null,
    precisaAtualizar: vencida || partidas.some((p) => p.fonte === "ranked" && p.pendente),
  };
}

/** O ID da partida do relatório grátis da pessoa; null sem ele. */
export async function relatorioGratisDe(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await createServiceClient().from("relatorios_partida").select("dota_match_id").eq("user_id", userId).eq("gratis", true).maybeSingle();
  return data ? String(data.dota_match_id) : null;
}
