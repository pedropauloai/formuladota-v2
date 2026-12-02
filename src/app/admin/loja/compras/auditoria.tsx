"use client";

// A auditoria de compras na tela: os totais do que está listado, a busca (nome, e-mail, WhatsApp, código
// do pedido ou do pagamento), e duas vistas: por pessoa (quem pagou; "todos" inclui quem só gerou Pix ou só
// ganhou cortesia) e por pedido (todos os pedidos, filtrados pelo status).

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { panel, plate } from "@/components/v2";
import { UserAvatar } from "@/components/ui/avatar";
import {
  STATUS_PEDIDO,
  STATUS_ROTULO,
  filtrarPedidos,
  filtrarPessoas,
  pedidosDe,
  totaisDe,
  type PessoaVista,
  type StatusPedido,
} from "@/lib/admin/compras/modelo";
import { cn } from "@/lib/utils";
import { COLUNAS_PESSOA, LinhaPessoa } from "./linha-pessoa";
import { metodo, Pagamento, quando, reais, Status } from "./pecas";

export type Aba = "pessoas" | "pedidos";

interface Props {
  pessoas: PessoaVista[];
  teste: boolean;
  inicial: { aba: Aba; status: StatusPedido | "todos"; busca: string };
}

function Total({ valor, rotulo, ouro }: { valor: string; rotulo: string; ouro?: boolean }) {
  return (
    <div>
      <p className={cn("font-display-condensed text-[2.25rem] leading-none", ouro ? "text-gold" : "text-text-display")}>{valor}</p>
      <p className="mt-1 text-sm text-text-muted">{rotulo}</p>
    </div>
  );
}

const COLUNAS_PEDIDO = "grid grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1.3fr)_7rem_8rem_8.5rem_6rem] items-baseline gap-x-4";

function TabelaPedidos({ pessoas, busca, status }: { pessoas: PessoaVista[]; busca: string; status: StatusPedido | "todos" }) {
  const linhas = useMemo(() => filtrarPedidos(pedidosDe(pessoas), { busca, status }), [pessoas, busca, status]);
  if (linhas.length === 0) return <p className="px-4 py-10 text-center text-[15px] text-text-muted">Nenhum pedido com esse filtro.</p>;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1040px]">
        <div className={cn(COLUNAS_PEDIDO, "border-b border-white/[0.06] px-4 py-2 text-sm text-text-faded")}>
          <span>Pedido em</span>
          <span>Pessoa</span>
          <span>Produto</span>
          <span className="text-right">Valor</span>
          <span>Status</span>
          <span>Mercado Pago</span>
          <span>Origem</span>
        </div>
        <ul data-compras-pedidos>
          {linhas.map((o) => (
            <li key={o.id} className={cn(COLUNAS_PEDIDO, "border-b border-white/[0.05] px-4 py-2.5 text-sm")} data-compra-pedido={o.id}>
              <span className="tabular-nums text-text-muted">{quando(o.criado_em)}</span>
              <span className="flex min-w-0 items-center gap-2">
                <UserAvatar src={o.pessoa.avatarUrl ?? undefined} alt="" fallback={o.pessoa.nomeVisto.slice(0, 2).toUpperCase()} size="xs" />
                <span className="truncate text-text-display">{o.pessoa.nomeVisto}</span>
              </span>
              <span className="truncate text-text-body">
                {o.produto} · {o.opcao}
              </span>
              <span className="text-right tabular-nums text-text-body">
                {reais(o.valor_cents)}
                <span className="block text-text-faded">{metodo(o.metodo)}</span>
              </span>
              <Status status={o.status} />
              <Pagamento pedido={o} />
              <span className="truncate text-text-muted">{o.origem}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ListaPessoas({ lista, teste }: { lista: PessoaVista[]; teste: boolean }) {
  if (lista.length === 0) return <p className="px-4 py-10 text-center text-[15px] text-text-muted">Ninguém com esse filtro.</p>;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[960px]">
        <div className={cn(COLUNAS_PESSOA, "border-b border-white/[0.06] px-4 py-2 text-sm text-text-faded")}>
          <span>Pessoa</span>
          <span>Pago</span>
          <span>Pedidos pagos</span>
          <span>Partidas da party</span>
          <span>Última compra</span>
          <span />
        </div>
        <ul data-compras-pessoas>
          {lista.map((p) => (
            <LinhaPessoa key={p.chave} pessoa={p} teste={teste} />
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Auditoria({ pessoas, teste, inicial }: Props) {
  const [aba, setAba] = useState<Aba>(inicial.aba);
  const [busca, setBusca] = useState(inicial.busca);
  const [todos, setTodos] = useState(false);
  const [status, setStatus] = useState<StatusPedido | "todos">(inicial.status);
  const lista = useMemo(() => filtrarPessoas(pessoas, { busca, todos }), [pessoas, busca, todos]);
  const totais = totaisDe(lista);
  const filtros: Array<StatusPedido | "todos"> = ["todos", ...STATUS_PEDIDO];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-12 gap-y-4" data-compras-totais>
        <Total valor={reais(totais.pagoCents)} rotulo="pagos" ouro />
        {totais.reembolsadoCents > 0 && <Total valor={reais(totais.reembolsadoCents)} rotulo="reembolsados" />}
        {totais.doadoCents > 0 && <Total valor={reais(totais.doadoCents)} rotulo="em doações, fora do pago" />}
        <Total valor={String(totais.pessoas)} rotulo={totais.pessoas === 1 ? "pessoa" : "pessoas"} />
        <Total valor={String(totais.pedidosPagos)} rotulo={totais.pedidosPagos === 1 ? "pedido pago" : "pedidos pagos"} />
        <Total valor={String(totais.saldo)} rotulo="partidas em aberto" />
      </div>

      <section className={cn(panel(), "overflow-hidden")} aria-label="Compras">
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] p-4">
          <div className="flex gap-2" role="group" aria-label="Vista">
            {(["pessoas", "pedidos"] as const).map((a) => (
              <button key={a} type="button" className={plate({ kind: "tab" })} aria-pressed={aba === a} onClick={() => setAba(a)}>
                {a === "pessoas" ? "Por pessoa" : "Por pedido"}
              </button>
            ))}
          </div>
          <label className="relative min-w-[16rem] flex-1">
            <span className="sr-only">Buscar</span>
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faded" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Nome, e-mail, WhatsApp ou código do pagamento"
              className="h-10 w-full rounded-[var(--radius-button)] border border-white/10 bg-bg-deep pl-9 pr-3 text-[15px] text-text-display placeholder:text-text-faded focus:border-white/30 focus:outline-none"
              data-compras-busca
            />
          </label>
          {aba === "pessoas" ? (
            <label className="flex cursor-pointer items-center gap-2 text-[15px] text-text-body">
              <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} className="size-4 accent-[var(--color-play-primary)]" data-compras-todos />
              Incluir quem não pagou
            </label>
          ) : (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
              {filtros.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={status === s}
                  onClick={() => setStatus(s)}
                  className={cn(
                    "h-9 rounded-sm border px-3 text-sm transition-colors",
                    status === s ? "border-white/30 bg-white/[0.08] text-text-display" : "border-white/[0.08] text-text-muted hover:text-text-display",
                  )}
                  data-compras-status={s}
                >
                  {s === "todos" ? "Todos" : STATUS_ROTULO[s]}
                </button>
              ))}
            </div>
          )}
        </div>
        {aba === "pessoas" ? <ListaPessoas lista={lista} teste={teste} /> : <TabelaPedidos pessoas={pessoas} busca={busca} status={status} />}
      </section>
    </div>
  );
}
