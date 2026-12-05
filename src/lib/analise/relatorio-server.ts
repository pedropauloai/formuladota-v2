// O Relatório FORMULADOTA no servidor: o guardado (validado na leitura) ou um novo, montado da partida da pessoa com a build
// da faixa (/meta) e a mediana do herói, e guardado por partida. Guardado com a versão das regras de antes, ou sem a
// análise do replay que agora chegou, ele se refaz. Quem pode ver decide a página (acesso.ts); aqui só se confere dono.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { readCache, PATCH_LIST_KEY } from "@/lib/dota/hero-meta/store";
import { isPatchList } from "@/lib/dota/hero-meta/refresh-parts";
import { buildWindow } from "@/lib/dota/hero-meta/weeks";
import { assembleBuild, sumBuildWeeks } from "@/lib/dota/hero-meta/assemble";
import { isBuildWeekData } from "@/lib/dota/hero-meta/stratz-build";
import { buildPairOf, faixaFromRankTier, type Faixa } from "@/lib/dota/hero-meta/faixas";
import type { Json } from "@/types/database";
import { partidaDoDono } from "./fonte-server";
import { benchmarkAltoNivel, medianasDoHeroi } from "./opendota-server";
import { funcaoDe, jogadoresOrdenados, posicaoDe } from "./resumo";
import { metaItensDaBuild } from "./relatorio/meta-itens";
import { montarRelatorio } from "./relatorio/montar";
import { RELATORIO_VERSAO, relatorioSchema, type MetaItem, type RelatorioPartida } from "./relatorio/tipos";

export interface RelatorioGuardado {
  relatorio: RelatorioPartida;
  gratis: boolean;
  completo: boolean;
  versao: number;
}

/** Os itens núcleo da build da faixa na janela do patch; null sem a faixa ou sem a combinação no banco. */
export async function metaItensDaFaixa(heroiId: number, posicao: number, faixa: Faixa | null, now = new Date()): Promise<MetaItem[] | null> {
  if (!faixa) return null;
  const supabase = createServiceClient();
  const lista = (await readCache(supabase, [PATCH_LIST_KEY])).get(PATCH_LIST_KEY)?.data;
  const janela = buildWindow(isPatchList(lista) ? lista.patches : [], now);
  if (!janela || janela.weeks.length === 0) return null;
  const { data, error } = await supabase
    .from("dota_hero_week")
    .select("data")
    .eq("hero_id", heroiId)
    .eq("position", posicao)
    .eq("bracket", buildPairOf(faixa))
    .eq("kind", "build")
    .in("week_start", janela.weeks);
  if (error) throw new Error(`ler a build da faixa falhou: ${error.message}`);
  const somada = sumBuildWeeks((data ?? []).map((r): unknown => r.data).filter(isBuildWeekData));
  if (!somada || somada.matches <= 0) return null;
  const itens = metaItensDaBuild(assembleBuild(somada, heroiId));
  return itens.length > 0 ? itens : null;
}

/** O relatório guardado da pessoa para a partida; null sem ele ou se o JSON guardado não passa na validação. */
export async function relatorioGuardado(userId: string, dotaMatchId: number): Promise<RelatorioGuardado | null> {
  const { data } = await createServiceClient()
    .from("relatorios_partida")
    .select("relatorio, gratis, completo, versao")
    .eq("user_id", userId)
    .eq("dota_match_id", dotaMatchId)
    .maybeSingle();
  if (!data) return null;
  const lido = relatorioSchema.safeParse(data.relatorio);
  if (!lido.success) return null;
  return { relatorio: lido.data as RelatorioPartida, gratis: data.gratis, completo: data.completo, versao: data.versao };
}

/** Monta da partida da pessoa e guarda; null quando ela não é dona ou a partida ainda não tem o JSON. */
export async function gerarRelatorio(userId: string, dotaMatchId: number, opts: { gratis: boolean }): Promise<RelatorioPartida | null> {
  const fonte = await partidaDoDono(userId, dotaMatchId);
  if (!fonte) return null;
  const jogadores = jogadoresOrdenados(fonte.match);
  const eu = jogadores[fonte.index] ?? {};
  const heroiId = Number(eu.hero_id ?? 0);
  const posicao = posicaoDe(jogadores, fonte.index, fonte.posicaoAtribuida);
  const faixa = faixaFromRankTier(typeof eu.rank_tier === "number" ? eu.rank_tier : null);
  const [metaItens, medianas, benchmark] = await Promise.all([
    metaItensDaFaixa(heroiId, posicao, faixa).catch(() => null),
    medianasDoHeroi(heroiId),
    benchmarkAltoNivel(heroiId, funcaoDe(posicao)).catch(() => null),
  ]);
  const relatorio = relatorioSchema.parse(
    montarRelatorio(fonte.match, fonte.index, { fonte: fonte.fonte, posicaoAtribuida: fonte.posicaoAtribuida }, { metaItens, medianas, benchmarkAltoNivel: benchmark })
  ) as RelatorioPartida;
  const { error } = await createServiceClient()
    .from("relatorios_partida")
    .upsert(
      { user_id: userId, dota_match_id: dotaMatchId, fonte: fonte.fonte, versao: RELATORIO_VERSAO, completo: relatorio.partida.analisada, gratis: opts.gratis, relatorio: relatorio as unknown as Json },
      { onConflict: "user_id,dota_match_id" }
    );
  if (error) throw new Error(`guardar o relatório falhou: ${error.message}`);
  return relatorio;
}

/** O relatório para mostrar: o guardado em dia, ou um novo (mantendo a marca de grátis de quem já tinha). */
export async function relatorioParaMostrar(userId: string, dotaMatchId: number, opts: { gratis: boolean }): Promise<RelatorioGuardado | null> {
  const guardado = await relatorioGuardado(userId, dotaMatchId);
  if (guardado && guardado.versao === RELATORIO_VERSAO && guardado.completo) return guardado;
  const gratis = guardado?.gratis ?? opts.gratis;
  const novo = await gerarRelatorio(userId, dotaMatchId, { gratis });
  if (!novo) return guardado;
  return { relatorio: novo, gratis, completo: novo.partida.analisada, versao: RELATORIO_VERSAO };
}
