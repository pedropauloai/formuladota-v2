// "Como ganhar Shards" da /planos: as regras de ganho de XP e Shards como a tela mostra. Regra pura: confere o formato
// do que o banco devolve (progresso_regras, migration 250) e monta as linhas. Cada número vem de onde é creditado:
// partida, marcos, compra e níveis do banco (o teste scripts/seguranca/battlepass-anual.sql prova que batem com o
// crédito); o bônus do Battlepass da configuração que o cron usa; o XP do quiz da constante que o quiz usa; os pacotes
// do catálogo. Fonte que hoje não dá nada (a liga, a sala de voz) não entra.

import { z } from "zod";

const inteiro = z.number().int();

const regrasSchema = z.object({
  party: z.object({ xp: inteiro, shards: inteiro }),
  marcos: z.array(z.object({ partidas: inteiro.positive(), shards: inteiro })),
  compra: z.object({ xp_por_real: inteiro }),
  niveis: z.array(z.object({ nivel: inteiro, xp: inteiro, shards: inteiro })),
});

export interface PacoteDeShards {
  precoCents: number;
  shards: number;
}

export interface ComoGanhar {
  /** Shards e XP de cada partida no time do PPA. */
  partida: { shards: number; xp: number } | null;
  /** Marcos das partidas com o PPA (a primeira e a décima), uma vez cada. */
  marcos: { partidas: number; shards: number }[];
  /** Shards do Battlepass por mês. */
  battlepass: number | null;
  pacotes: PacoteDeShards[];
  /** Shards de cada nível que dá algo (2 a 30). */
  niveis: { nivel: number; shards: number }[];
  /** O que dá XP: a partida, a compra (por real) e o quiz quando ligado. */
  xp: { partida: number | null; porReal: number | null; quiz: number | null };
}

interface Extras {
  battlepassShards: number;
  /** XP de cada pergunta nova certa do quiz; null com o quiz desligado. */
  quizXp: number | null;
  pacotes: PacoteDeShards[];
}

const positivo = (valor: number | null | undefined): number | null => (valor && valor > 0 ? valor : null);

export function montarComoGanhar(regras: unknown, extras: Extras): ComoGanhar | null {
  const parsed = regrasSchema.safeParse(regras);
  if (!parsed.success) return null;
  const r = parsed.data;
  const partidaDaAlgo = r.party.shards > 0 || r.party.xp > 0;
  return {
    partida: partidaDaAlgo ? { shards: r.party.shards, xp: r.party.xp } : null,
    marcos: r.marcos.filter((m) => m.shards > 0).sort((a, b) => a.partidas - b.partidas),
    battlepass: positivo(extras.battlepassShards),
    pacotes: extras.pacotes.filter((p) => p.shards > 0),
    niveis: r.niveis
      .filter((n) => n.nivel >= 2 && n.shards > 0)
      .sort((a, b) => a.nivel - b.nivel)
      .map(({ nivel, shards }) => ({ nivel, shards })),
    xp: { partida: positivo(r.party.xp), porReal: positivo(r.compra.xp_por_real), quiz: positivo(extras.quizXp) },
  };
}
