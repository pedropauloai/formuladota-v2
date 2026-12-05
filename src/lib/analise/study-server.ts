// Study no servidor: ler os replays curados para o Relatório, medir a
// demanda por herói+posição e guardar o que o curador escolhe.
// Service role: study_replays só abre para o servidor gravar; a leitura
// pública vem da policy da migration 228.
//
// O acesso à tabela usa o mesmo cast do match_details (page.tsx): a tabela
// nasce na migration 228, posterior aos tipos gerados. Depois de
// `pnpm db:gen-types`, trocar pelo acesso tipado.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { openDotaFetch } from "@/lib/dota/opendota-fetch";
import { readCache, writeCache } from "@/lib/dota/hero-meta/store";
import { guardarPartida } from "./arquivo-server";
import { escolherStudy, linkDoErro, type ErroRef, type StudyCandidato, type StudyLink } from "./study";
import type { RelatorioPartida } from "./relatorio/tipos";

/** Uma linha de study_replays, como o banco devolve (snake_case). */
export interface LinhaStudy {
  dota_match_id: number;
  hero_id: number;
  position: number;
  funcao: "core" | "suporte";
  patch: number;
  nivel: "pendente" | "completo" | "basico";
  fonte: "opendota_public" | "pro";
  venceu: boolean;
  gpm: number | null;
  duracao_s: number;
  heroi_index: number;
  inicio: string;
  stratz_path: string | null;
  stratz_fetched_at: string | null;
  stratz_attempts: number;
  stratz_last_error: string | null;
  stratz_checked_at: string | null;
  stratz_gave_up_at: string | null;
  curado_em: string;
}

type Supabase = ReturnType<typeof createServiceClient>;

interface SeletorStudy extends PromiseLike<{ data: LinhaStudy[] | null; error: { message: string } | null }> {
  eq(coluna: string, valor: string | number): SeletorStudy;
  in(coluna: string, valores: readonly string[]): SeletorStudy;
  order(coluna: string, opts: { ascending: boolean }): SeletorStudy;
  limit(n: number): SeletorStudy;
}

interface TabelaStudy {
  select(colunas: string): SeletorStudy;
  upsert(linha: Record<string, unknown>, opts: { onConflict: string }): PromiseLike<{ error: { message: string } | null }>;
  update(patch: Record<string, unknown>): {
    eq(coluna: string, valor: number): PromiseLike<{ error: { message: string } | null }>;
  };
  delete(): {
    eq(coluna: string, valor: number): PromiseLike<{ error: { message: string } | null }>;
  };
}

function tabelaStudy(supabase: Supabase): TabelaStudy {
  return supabase.from("study_replays" as never) as unknown as TabelaStudy;
}

/** Pendente nunca vira candidato: sem parse OpenDota não há mapa 2D. */
function paraCandidato(l: LinhaStudy): StudyCandidato | null {
  if (l.nivel === "pendente") return null;
  return {
    dotaMatchId: Number(l.dota_match_id),
    heroId: l.hero_id,
    position: l.position,
    funcao: l.funcao,
    patch: l.patch,
    nivel: l.nivel,
    fonte: l.fonte,
    venceu: l.venceu,
    gpm: l.gpm,
    duracaoS: l.duracao_s,
    heroiIndex: l.heroi_index,
    curadoEm: l.curado_em,
  };
}

/**
 * Os links Study dos erros do relatório: um por erro do resumo (máx. 3)
 * e um por constatação-erro com segundo na lista completa. Sem candidato
 * para aquele herói+posição, o erro fica sem link (nunca link genérico).
 * Uma leitura no banco, sem OpenDota: a página do relatório pode chamar
 * sem pesar na visita. `patchAtual` é null na v1 (o relatório não guarda
 * o patch) — a preferência por patch só ordena quando alguém passa o patch.
 */
export async function studyParaErros(
  relatorio: RelatorioPartida,
  opts: { patchAtual?: number | null; incluirPro?: boolean } = {},
): Promise<Record<string, StudyLink>> {
  const p = relatorio.partida;
  const { data, error } = await tabelaStudy(createServiceClient())
    .select("*")
    .eq("hero_id", p.heroiId)
    .eq("position", p.posicao)
    .in("nivel", ["completo", "basico"])
    .order("curado_em", { ascending: false })
    .limit(20);
  if (error) throw new Error(`ler os replays Study falhou: ${error.message}`);
  const candidatos = (data ?? []).map(paraCandidato).filter((c): c is StudyCandidato => c !== null);
  const erros = relatorio.resumo.erros;
  const alvos: ErroRef[] = [
    ...erros,
    ...relatorio.constatacoes.filter((c) => c.tipo === "erro" && c.segundo !== null && !erros.some((e) => e.id === c.id)),
  ];
  const out: Record<string, StudyLink> = {};
  for (const erro of alvos) {
    const link = linkDoErro(erro, escolherStudy(candidatos, p.heroiId, p.posicao, opts), erros);
    if (link) out[erro.id] = link;
  }
  return out;
}

/** A biblioteca Study (fase 2): os replays curados de um herói numa posição, na ordem da escolha. */export async function listarStudy(heroId: number, position: number): Promise<StudyCandidato[]> {
  const { data, error } = await tabelaStudy(createServiceClient())
    .select("*")
    .eq("hero_id", heroId)
    .eq("position", position)
    .in("nivel", ["completo", "basico"])
    .order("curado_em", { ascending: false })
    .limit(20);
  if (error) throw new Error(`listar os replays Study falhou: ${error.message}`);
  const todos = (data ?? []).map(paraCandidato).filter((c): c is StudyCandidato => c !== null);
  const ordenados = [...todos].sort((a, b) => {
    const nivel = (a.nivel === "completo" ? 0 : 1) - (b.nivel === "completo" ? 0 : 1);
    if (nivel !== 0) return nivel;
    if (Number(b.venceu) !== Number(a.venceu)) return Number(b.venceu) - Number(a.venceu);
    return (b.gpm ?? -1) - (a.gpm ?? -1) || Date.parse(b.curadoEm) - Date.parse(a.curadoEm);
  });
  return ordenados;
}

/**
 * O replay STRATZ de uma partida Study, para o viewer: o arquivo e a hora
 * da busca, ou null sem replay completo. É o fallback de loadReplayView /
 * replayUrlFor (stratz-replay-view-server.ts), que só leem
 * party_match_stratz: sem isto, o herói da partida Study não andava no
 * mapa. O arquivo é o mesmo do bucket stratz-reproducao (replayPath).
 */
export async function replayStudyPara(dotaMatchId: number): Promise<{ storagePath: string; fetchedAt: string } | null> {
  const { data, error } = await tabelaStudy(createServiceClient())
    .select("stratz_path, stratz_fetched_at")
    .eq("dota_match_id", dotaMatchId)
    .eq("nivel", "completo")
    .limit(1);
  if (error) throw new Error(`ler o replay Study falhou: ${error.message}`);
  const linha = (data ?? [])[0];
  if (!linha?.stratz_path || !linha.stratz_fetched_at) return null;
  return { storagePath: linha.stratz_path, fetchedAt: linha.stratz_fetched_at };
}

/** A fila do curador: pendentes (esperando o parse) e básicos (esperando o replay STRATZ). */export async function listarFilaStudy(): Promise<{ pendentes: LinhaStudy[]; basicos: LinhaStudy[] }> {
  const { data, error } = await tabelaStudy(createServiceClient())
    .select("*")
    .in("nivel", ["pendente", "basico"])
    .order("curado_em", { ascending: true })
    .limit(200);
  if (error) throw new Error(`ler a fila Study falhou: ${error.message}`);
  const linhas = data ?? [];
  return {
    pendentes: linhas.filter((l) => l.nivel === "pendente"),
    basicos: linhas.filter((l) => l.nivel === "basico"),
  };
}

/**
 * A demanda por herói+posição: os pares dos relatórios mais recentes (os
 * 500 dota_match_id maiores — o id cresce com o tempo, então é o recorte
 * mais novo sem depender de coluna de data). O curador começa por aqui.
 */
export async function demandaStudy(limiteRelatorios = 500): Promise<{ heroId: number; position: number; count: number }[]> {
  const { data, error } = await createServiceClient()
    .from("relatorios_partida")
    .select("relatorio")
    .order("dota_match_id", { ascending: false })
    .limit(limiteRelatorios);
  if (error) throw new Error(`ler a demanda Study falhou: ${error.message}`);
  const contagem = new Map<string, { heroId: number; position: number; count: number }>();
  for (const row of data ?? []) {
    const partida = (row.relatorio as unknown as { partida?: { heroiId?: unknown; posicao?: unknown } } | null)?.partida;
    const heroId = typeof partida?.heroiId === "number" ? partida.heroiId : null;
    const position = typeof partida?.posicao === "number" ? partida.posicao : null;
    if (heroId === null || position === null) continue;
    const chave = `${heroId}:${position}`;
    const atual = contagem.get(chave) ?? { heroId, position, count: 0 };
    atual.count += 1;
    contagem.set(chave, atual);
  }
  return [...contagem.values()].sort((a, b) => b.count - a.count || a.heroId - b.heroId || a.position - b.position);
}

const chaveGpmDivine = (heroId: number): string => `study_gpm_divine_${heroId}_v1`;

/**
 * A mediana Divine de GPM do herói (/benchmarks bracket 7), guardada 7
 * dias em dota_meta_cache — a barra de qualidade do curador. null sem
 * dados (a OpenDota pode não ter o bracket para herói pouco jogado) e o
 * curador aceita só com vitória + rank. Não usa a Fatia 3: quando ela
 * estiver aplicada, isto pode delegar para benchmarkAltoNivel().
 */
export async function medianaGpmDivine(heroId: number, now = new Date()): Promise<number | null> {
  const supabase = createServiceClient();
  const chave = chaveGpmDivine(heroId);
  try {
    const guardada = (await readCache(supabase, [chave])).get(chave);
    if (guardada && now.getTime() - Date.parse(guardada.at) < 7 * 24 * 60 * 60_000) {
      const valor = (guardada.data as { mediana?: unknown } | null)?.mediana;
      if (typeof valor === "number") return valor;
    }
    const res = await openDotaFetch(`/benchmarks?hero_id=${heroId}&bracket=7`, { timeoutMs: 7_000 });
    const raw = (await res.json()) as unknown;
    const lista = (raw as { result?: { gold_per_min?: { percentile: number; value: number | null }[] } } | null)?.result?.gold_per_min;
    const mediana = lista?.find((p) => p.percentile === 0.5)?.value ?? null;
    if (typeof mediana !== "number") return null;
    await writeCache(supabase, chave, { mediana }, now);
    return mediana;
  } catch {
    return null;
  }
}

/**
 * Guarda o JSON da partida Study no bucket ranked-partidas e cria a linha
 * em ranked_partidas — o mesmo caminho da ranked importada, sem dono: é
 * isso que faz loadRankedScoreboard() resolver a partida na página de
 * replay. Reaproveita guardarPartida (arquivo-server) e o formato de linha
 * de importarLista/irAOpenDota (importar-server).
 */
export async function guardarStudyPartida(
  dotaMatchId: number,
  match: Record<string, unknown>,
  now = new Date(),
): Promise<{ path: string }> {
  const arquivo = await guardarPartida(dotaMatchId, match);
  const agora = now.toISOString();
  const inicio = typeof match.start_time === "number" ? new Date(match.start_time * 1000).toISOString() : agora;
  const duracao = typeof match.duration === "number" ? Math.trunc(match.duration) : 0;
  const { error } = await createServiceClient()
    .from("ranked_partidas")
    .upsert(
      {
        dota_match_id: dotaMatchId,
        start_time: inicio,
        duration_s: duracao,
        storage_path: arquivo.path,
        gzip_bytes: arquivo.gzipBytes,
        fetched_at: agora,
        parsed: typeof match.version === "number",
        checked_at: agora,
      },
      { onConflict: "dota_match_id" },
    );
  if (error) throw new Error(`guardar a partida Study falhou: ${error.message}`);
  return { path: arquivo.path };
}

/** Registra (ou atualiza) o replay curado em study_replays. */
export async function registrarStudy(linha: Omit<LinhaStudy, "curado_em" | "stratz_attempts" | "stratz_last_error" | "stratz_checked_at" | "stratz_gave_up_at"> & Partial<Pick<LinhaStudy, "stratz_attempts" | "stratz_last_error" | "stratz_checked_at" | "stratz_gave_up_at">>): Promise<void> {
  const { error } = await tabelaStudy(createServiceClient()).upsert(
    {
      dota_match_id: linha.dota_match_id,
      hero_id: linha.hero_id,
      position: linha.position,
      funcao: linha.funcao,
      patch: linha.patch,
      nivel: linha.nivel,
      fonte: linha.fonte,
      venceu: linha.venceu,
      gpm: linha.gpm,
      duracao_s: linha.duracao_s,
      heroi_index: linha.heroi_index,
      inicio: linha.inicio,
      stratz_path: linha.stratz_path ?? null,
      stratz_fetched_at: linha.stratz_fetched_at ?? null,
      stratz_attempts: linha.stratz_attempts ?? 0,
      stratz_last_error: linha.stratz_last_error ?? null,
      stratz_checked_at: linha.stratz_checked_at ?? null,
      stratz_gave_up_at: linha.stratz_gave_up_at ?? null,
      curado_em: new Date().toISOString(),
    },
    { onConflict: "dota_match_id" },
  );
  if (error) throw new Error(`registrar o replay Study falhou: ${error.message}`);
}

/** Atualiza só o estado do replay STRATZ de uma linha curada. */
export async function marcarReplayStudy(
  dotaMatchId: number,
  patch: Partial<Pick<LinhaStudy, "nivel" | "stratz_path" | "stratz_fetched_at" | "stratz_attempts" | "stratz_last_error" | "stratz_checked_at" | "stratz_gave_up_at">>,
): Promise<void> {
  const { error } = await tabelaStudy(createServiceClient()).update(patch).eq("dota_match_id", dotaMatchId);
  if (error) throw new Error(`atualizar o replay Study falhou: ${error.message}`);
}

/** Apaga um pendente velho sem parse (a partida pode ser redescoberta depois). */
export async function removerStudyPendente(dotaMatchId: number): Promise<void> {
  const { error } = await tabelaStudy(createServiceClient()).delete().eq("dota_match_id", dotaMatchId);
  if (error) throw new Error(`remover o pendente Study falhou: ${error.message}`);
}
