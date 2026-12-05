// O Relatório FORMULADOTA de uma partida: constatações por regra, com os números que justificam cada uma, e o resumo (até 3
// acertos, os 3 erros que mais custaram e a tarefa). Guardado em relatorios_partida.relatorio e validado na leitura.
// As constatações guardam a regra e a medida separadas do texto: uma IA pode, no futuro, só reescrever o texto.

import { z } from "zod";
import type { BenchmarkAltoNivel, ComparativoBenchmark } from "../benchmark-immortal";

/** Reexportado para quem monta o relatório (`montar.ts`); o tipo vive em `benchmark-immortal.ts`. */
export type { ComparativoBenchmark };

/** Sobe quando uma regra, um limiar ou um texto muda: o relatório guardado com a versão de antes se refaz na visita. */
export const RELATORIO_VERSAO = 1;

export const REGRAS = [
  "farm_10",
  "farm_ritmo",
  "farm_gpm",
  "morte",
  "rota_sem_morte",
  "luta_perdida",
  "luta_presenca",
  "rota_10",
  "lh_10",
  "visao",
  "recompra",
  "item",
  "mediana",
  "nota",
] as const;
export type RegraId = (typeof REGRAS)[number];

export const GRUPOS = ["farm", "rota", "morte", "luta", "visao", "recompra", "item", "mediana", "nota"] as const;
export type Grupo = (typeof GRUPOS)[number];

export type ValorMedida = number | string | boolean | null | number[];

export interface Constatacao {
  /** Único no relatório: "morte:1" (a janela), "item:blink", "farm_10". */
  id: string;
  regra: RegraId;
  /** O resumo leva no máximo uma constatação de cada grupo, para não repetir a mesma história. */
  grupo: Grupo;
  tipo: "acerto" | "erro";
  /** O segundo da partida em que aconteceu (ou o ponto de controle, como o minuto 10); null quando é da partida toda. */
  segundo: number | null;
  /** O custo do erro ou o ganho do acerto, em ouro; null quando a regra não mede ouro. */
  ouro: number | null;
  /** O tempo envolvido, em segundos (tempo morto, atraso do item); null quando não se aplica. */
  tempo: number | null;
  /** De 0 a 1: ordena o que não tem ouro (quanto passou do limiar). */
  intensidade: number;
  /** Os números que justificam a constatação. */
  medida: Record<string, ValorMedida>;
  /** O texto fixo na voz do PPA, com os números da partida. */
  texto: string;
}

export interface Tarefa {
  regra: RegraId | "manter";
  texto: string;
}

export interface RelatorioPartida {
  versao: number;
  partida: {
    id: string;
    fonte: "ranked" | "liga";
    heroiId: number;
    posicao: number;
    funcao: "core" | "suporte";
    /** A faixa de medalha do /meta (rank_tier da Valve na partida); null sem medalha pública. */
    faixa: string | null;
    vitoria: boolean | null;
    duracaoS: number;
    /** A partida tinha a análise do replay (sem ela, só as regras da partida toda). */
    analisada: boolean;
    nota: number | null;
    kda: [number, number, number];
    gpm: number | null;
    xpm: number | null;
  };
  constatacoes: Constatacao[];
  resumo: { acertos: Constatacao[]; erros: Constatacao[]; tarefa: Tarefa };
  /** Só exibição: o valor do jogador contra a mediana Divine/Immortal no mesmo herói. Nunca entra no resumo. */
  comparativo?: ComparativoBenchmark;
}

/** Um item núcleo da build da faixa: a chave do item, o minuto mediano da primeira compra e a parte das partidas. */
export interface MetaItem {
  chave: string;
  minuto: number;
  parte: number;
}

export const STATS_MEDIANA = ["gold_per_min", "xp_per_min", "last_hits_per_min", "hero_damage_per_min", "tower_damage", "hero_healing_per_min"] as const;
export type StatMediana = (typeof STATS_MEDIANA)[number];

/** O que vem de fora da partida: a build da faixa e a mediana do herói (OpenDota /benchmarks). */
export interface ContextoRelatorio {
  metaItens: MetaItem[] | null;
  medianas: Partial<Record<StatMediana, number>> | null;
  /** O benchmark de faixa alta do herói (Divine na v1); ausente/null sem ele, e o relatório segue sem comparativo. */
  benchmarkAltoNivel?: BenchmarkAltoNivel | null;
}

const valor = z.union([z.number(), z.string(), z.boolean(), z.null(), z.array(z.number())]);

const constatacaoSchema = z.object({
  id: z.string().min(1).max(80),
  regra: z.enum(REGRAS),
  grupo: z.enum(GRUPOS),
  tipo: z.enum(["acerto", "erro"]),
  segundo: z.number().int().nullable(),
  ouro: z.number().int().min(0).nullable(),
  tempo: z.number().int().min(0).nullable(),
  intensidade: z.number().min(0).max(1),
  medida: z.record(valor),
  texto: z.string().min(1).max(600),
});

export const relatorioSchema = z.object({
  versao: z.number().int().positive(),
  partida: z.object({
    id: z.string().regex(/^\d{1,19}$/),
    fonte: z.enum(["ranked", "liga"]),
    heroiId: z.number().int().nonnegative(),
    posicao: z.number().int().min(1).max(5),
    funcao: z.enum(["core", "suporte"]),
    faixa: z.string().nullable(),
    vitoria: z.boolean().nullable(),
    duracaoS: z.number().int().nonnegative(),
    analisada: z.boolean(),
    nota: z.number().min(0).max(1).nullable(),
    kda: z.tuple([z.number().int(), z.number().int(), z.number().int()]),
    gpm: z.number().nullable(),
    xpm: z.number().nullable(),
  }),
  constatacoes: z.array(constatacaoSchema).max(60),
  resumo: z.object({
    acertos: z.array(constatacaoSchema).max(3),
    erros: z.array(constatacaoSchema).max(3),
    tarefa: z.object({ regra: z.union([z.enum(REGRAS), z.literal("manter")]), texto: z.string().min(1).max(600) }),
  }),
  comparativo: z
    .object({
      heroiId: z.number().int().nonnegative(),
      funcao: z.enum(["core", "suporte"]),
      bracket: z.union([z.literal(7), z.literal(8)]),
      rotulo: z.enum(["Divine", "Immortal"]),
      stats: z.record(
        z.enum(STATS_MEDIANA),
        z.object({ mediana: z.number(), p10: z.number().nullable(), p90: z.number().nullable() }),
      ),
      valores: z.record(z.enum(STATS_MEDIANA), z.number()),
    })
    .optional(),
});
