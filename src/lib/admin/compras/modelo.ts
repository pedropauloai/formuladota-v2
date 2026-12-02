// Auditoria de compras: uma linha por pessoa (migrations 208 e 230) e os pedidos dela, buscados e filtrados
// na tela do admin. Doação convertida em partidas fica à parte do que a pessoa pagou. Regra pura.

import { z } from "zod";
import { sourceLabel } from "@/lib/loja/attribution";
import type { PixForaInfo } from "@/lib/loja/pix-fora";

export const STATUS_PEDIDO = ["pago", "pendente", "em_revisao", "expirado", "cancelado", "reembolsado"] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];

export const STATUS_ROTULO: Record<StatusPedido, string> = {
  pago: "Pago",
  pendente: "Esperando o Pix",
  em_revisao: "Em análise",
  expirado: "Expirou",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado",
};

const PedidoSchema = z.object({
  id: z.string(),
  criado_em: z.string(),
  pago_em: z.string().nullable(),
  produto: z.string(),
  opcao: z.string(),
  quantidade: z.number(),
  valor_cents: z.number(),
  metodo: z.string(),
  status: z.enum(STATUS_PEDIDO),
  mp_id: z.string().nullable(),
  avisado: z.boolean(),
  entregue_em: z.string().nullable(),
  utm_source: z.string().nullable(),
  referrer_host: z.string().nullable(),
  doacao: z.boolean(),
});

const CompradorSchema = z.object({
  chave: z.string(),
  user_id: z.string().nullable(),
  admin: z.boolean(),
  nome: z.string().nullable(),
  email: z.string().nullable(),
  whatsapp: z.string().nullable(),
  pago_cents: z.number(),
  doado_cents: z.number(),
  reembolsado_cents: z.number(),
  pedidos_pagos: z.number(),
  doacoes: z.number(),
  pedidos: z.number(),
  primeira_compra: z.string().nullable(),
  ultima_compra: z.string().nullable(),
  partidas_compradas: z.number(),
  partidas_doacao: z.number(),
  partidas_jogadas: z.number(),
  ultima_partida: z.string().nullable(),
  saldo: z.number(),
  ultima_atividade: z.string().nullable(),
  lista: z.array(PedidoSchema),
});

export const CompradoresSchema = z.array(CompradorSchema);
export type Comprador = z.infer<typeof CompradorSchema>;

/** O pedido como a tela mostra: o Pix fora da loja (decisão 31) leva a origem e a observação, lidas de details. */
export interface PedidoAuditoria extends z.infer<typeof PedidoSchema> {
  pixFora: PixForaInfo | null;
}

/** A pessoa como a tela mostra: o nome da conta (Discord ou Steam) vence o nome digitado no pedido. */
export interface PessoaVista extends Omit<Comprador, "lista"> {
  lista: PedidoAuditoria[];
  nomeVisto: string;
  avatarUrl: string | null;
}

export interface LinhaPedido extends PedidoAuditoria {
  pessoa: PessoaVista;
  origem: string;
}

export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/** Busca por nome, e-mail, WhatsApp (só os dígitos), código do pedido ou do pagamento no Mercado Pago. */
function casa(busca: string, textos: Array<string | null>, whatsapp: string | null): boolean {
  const termo = normalizar(busca);
  if (!termo) return true;
  if (normalizar(textos.filter(Boolean).join(" ")).includes(termo)) return true;
  const digitos = busca.replace(/\D/g, "");
  return digitos.length >= 4 && !!whatsapp?.includes(digitos);
}

/** Quem pagou, teve reembolso ou doou, por padrão; "todos" inclui quem só gerou Pix ou só ganhou cortesia. */
export function filtrarPessoas(pessoas: PessoaVista[], { busca, todos }: { busca: string; todos: boolean }): PessoaVista[] {
  return pessoas.filter((p) => {
    if (!todos && p.pedidos_pagos === 0 && p.reembolsado_cents === 0 && p.doacoes === 0) return false;
    const textos = [p.nomeVisto, p.nome, p.email, ...p.lista.flatMap((o) => [o.id, o.mp_id])];
    return casa(busca, textos, p.whatsapp);
  });
}

/** Todos os pedidos de todas as pessoas, do mais novo ao mais velho, com a origem da visita. */
export function pedidosDe(pessoas: PessoaVista[]): LinhaPedido[] {
  return pessoas
    .flatMap((pessoa) => pessoa.lista.map((o) => ({ ...o, pessoa, origem: sourceLabel(o) })))
    .sort((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em));
}

export function filtrarPedidos(pedidos: LinhaPedido[], { busca, status }: { busca: string; status: StatusPedido | "todos" }): LinhaPedido[] {
  return pedidos.filter((o) => {
    if (status !== "todos" && o.status !== status) return false;
    return casa(busca, [o.pessoa.nomeVisto, o.pessoa.nome, o.pessoa.email, o.produto, o.id, o.mp_id], o.pessoa.whatsapp);
  });
}

export interface Totais {
  pessoas: number;
  pagoCents: number;
  doadoCents: number;
  reembolsadoCents: number;
  pedidosPagos: number;
  saldo: number;
}

export function totaisDe(pessoas: PessoaVista[]): Totais {
  return pessoas.reduce<Totais>(
    (t, p) => ({
      pessoas: t.pessoas + 1,
      pagoCents: t.pagoCents + p.pago_cents,
      doadoCents: t.doadoCents + p.doado_cents,
      reembolsadoCents: t.reembolsadoCents + p.reembolsado_cents,
      pedidosPagos: t.pedidosPagos + p.pedidos_pagos,
      saldo: t.saldo + p.saldo,
    }),
    { pessoas: 0, pagoCents: 0, doadoCents: 0, reembolsadoCents: 0, pedidosPagos: 0, saldo: 0 },
  );
}

/** Status da URL (?status=pendente) que a tela entende; o resto vira "todos". */
export function statusDaUrl(valor: string | undefined): StatusPedido | "todos" {
  return STATUS_PEDIDO.find((s) => s === valor) ?? "todos";
}
