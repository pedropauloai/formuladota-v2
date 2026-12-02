// Formato dos números do painel do admin, como as funções das migrations 208 e 230 devolvem. Conferido com Zod na
// leitura: número que muda de formato no banco quebra alto, não vira zero na tela.

import { z } from "zod";

const n = z.number();

export const VendasSchema = z.object({
  receita_cents: n,
  pedidos_pagos: n,
  compradores: n,
  compradores_novos: n,
  reembolsados: n,
  reembolsado_cents: n,
  // Doação convertida em partidas (migration 230): fora da receita, numa linha à parte.
  doacoes: n,
  doacoes_cents: n,
  anterior: z.object({ receita_cents: n, pedidos_pagos: n, compradores: n, visitas: n }),
  funil: z.object({ visitas: n, pedidos: n, pagos: n, expirados: n, expirado_cents: n, pendentes: n, cancelados: n }),
  por_dia: z.array(z.object({ dia: z.string(), receita_cents: n, pedidos: n, visitas: n })),
  por_servico: z.array(z.object({ slug: z.string(), titulo: z.string(), pedidos: n, unidades: n, receita_cents: n })),
  top_compradores: z.array(
    z.object({ chave: z.string(), user_id: z.string().nullable(), nome: z.string().nullable(), receita_cents: n, pedidos: n }),
  ),
});

export const OperacaoSchema = z.object({
  fila: z.object({ pessoas: n, partidas: n }),
  jogadas: n,
  lives: z.object({ quantas: n, minutos: n, partidas: n }),
  pendencias: z.object({ sem_aviso: n, sem_entrega: n, pix_aberto: n }),
  agenda: z.object({ proximas: n, proxima_em: z.string().nullable() }),
});

export const ComunidadeSchema = z.object({
  cadastros: n,
  voz: z.object({ sessoes: n, pessoas: n, minutos: n }),
  uso: z.object({ bytes_30d: n.nullable(), teto_gb: n, medido_em: z.string().nullable() }).nullable(),
});

export type Vendas = z.infer<typeof VendasSchema>;
export type Operacao = z.infer<typeof OperacaoSchema>;
export type Comunidade = z.infer<typeof ComunidadeSchema>;

export interface Painel {
  vendas: Vendas;
  operacao: Operacao;
  comunidade: Comunidade;
}
