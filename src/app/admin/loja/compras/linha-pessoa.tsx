"use client";

// Uma pessoa na auditoria: o que pagou, as partidas e a última compra; aberta, mostra todos os pedidos e o
// extrato da party (lido do servidor só quando abre).

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { StatementList } from "@/components/loja/fila/statement-list";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import type { PessoaVista } from "@/lib/admin/compras/modelo";
import { sourceLabel } from "@/lib/loja/attribution";
import { cn } from "@/lib/utils";
import { extratoDoComprador } from "./actions";
import { dia, metodo, Pagamento, quando, reais, Status } from "./pecas";

export const COLUNAS_PESSOA = "grid grid-cols-[minmax(0,1.5fr)_10.5rem_7rem_minmax(0,1.3fr)_7rem_1.5rem] items-center gap-x-4";

function Extrato({ userId, teste }: { userId: string; teste: boolean }) {
  const [eventos, setEventos] = useState<StatementEvent[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void extratoDoComprador(userId, teste)
      .catch(() => ({ ok: false as const, error: "Sem conexão com o site agora." }))
      .then((r) => {
        if (!vivo) return;
        if (r.ok) setEventos(r.events);
        else setErro(r.error);
      });
    return () => {
      vivo = false;
    };
  }, [userId, teste]);
  if (erro) return <p className="text-sm text-error">{erro}</p>;
  if (!eventos) return <p className="text-sm text-text-muted">Carregando…</p>;
  return <StatementList events={eventos} showMatchId />;
}

function Pedidos({ pessoa }: { pessoa: PessoaVista }) {
  if (pessoa.lista.length === 0) return <p className="text-sm text-text-muted">Nenhum pedido na loja.</p>;
  return (
    <ul className="divide-y divide-white/[0.05]" data-compra-pedidos>
      {pessoa.lista.map((o) => (
        <li key={o.id} className="grid grid-cols-[8.5rem_minmax(0,1fr)_6.5rem_8rem] items-baseline gap-x-4 py-2 text-sm" data-compra-pedido={o.id}>
          <span className="tabular-nums text-text-muted">{quando(o.criado_em)}</span>
          <span className="min-w-0">
            <span className="block truncate text-text-display">
              {o.produto} · {o.opcao}
            </span>
            <span className="block text-text-faded">
              {metodo(o.metodo)}, origem {sourceLabel(o)}
              {o.status === "pago" && !o.avisado ? ", aviso não entregue" : ""}
              {o.entregue_em ? `, entregue em ${dia(o.entregue_em)}` : ""}
              {o.pixFora?.observacao ? `, obs.: ${o.pixFora.observacao}` : ""}
            </span>
          </span>
          <span className="text-right tabular-nums text-text-body">{reais(o.valor_cents)}</span>
          <span className="flex flex-col items-end gap-0.5 text-right">
            <Status status={o.status} />
            <Pagamento pedido={o} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function LinhaPessoa({ pessoa, teste }: { pessoa: PessoaVista; teste: boolean }) {
  const [aberta, setAberta] = useState(false);
  const painelId = `compra-${pessoa.chave}`;
  return (
    <li className="border-b border-white/[0.05]" data-compra-pessoa={pessoa.chave}>
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        aria-controls={painelId}
        className={cn(COLUNAS_PESSOA, "w-full px-4 py-3 text-left text-[15px] transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-play-primary")}
      >
        <span className="flex min-w-0 items-center gap-3">
          <UserAvatar src={pessoa.avatarUrl ?? undefined} alt="" fallback={pessoa.nomeVisto.slice(0, 2).toUpperCase()} size="xs" />
          <span className="truncate text-text-display">{pessoa.nomeVisto}</span>
          {pessoa.admin && <span className="shrink-0 rounded-sm border border-white/15 px-1.5 text-xs uppercase tracking-wide text-text-muted">admin</span>}
        </span>
        <span className="tabular-nums">
          <span className={cn("block", pessoa.pago_cents > 0 ? "text-gold" : "text-text-faded")}>{reais(pessoa.pago_cents)}</span>
          {pessoa.doado_cents > 0 && (
            <span className="block whitespace-nowrap text-sm text-text-muted" data-compra-doado={pessoa.doado_cents}>
              + {reais(pessoa.doado_cents)} doação
            </span>
          )}
        </span>
        <span className="tabular-nums text-text-body">
          {pessoa.pedidos_pagos}
          <span className="text-text-faded"> de {pessoa.pedidos}</span>
        </span>
        <span className="truncate text-text-body">
          {pessoa.partidas_compradas} {pessoa.partidas_compradas === 1 ? "comprada" : "compradas"}
          {pessoa.partidas_doacao > 0 ? `, ${pessoa.partidas_doacao} por doação` : ""}, {pessoa.partidas_jogadas}{" "}
          {pessoa.partidas_jogadas === 1 ? "jogada" : "jogadas"}, <span className="text-gold">saldo {pessoa.saldo}</span>
        </span>
        <span className="tabular-nums text-text-muted">{dia(pessoa.ultima_compra)}</span>
        <ChevronDown size={16} aria-hidden="true" className={cn("text-text-faded transition-transform", aberta && "rotate-180")} />
      </button>
      {aberta && (
        <div id={painelId} className="grid gap-6 bg-black/20 px-4 pb-5 pt-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <p className="pb-1 text-sm text-text-muted">
              Pedidos
              {pessoa.email ? ` · ${pessoa.email}` : ""}
              {pessoa.whatsapp && (
                <>
                  {" · "}
                  <a href={`https://wa.me/${pessoa.whatsapp}`} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-text-display hover:underline">
                    WhatsApp
                  </a>
                </>
              )}
              {pessoa.reembolsado_cents > 0 ? ` · ${reais(pessoa.reembolsado_cents)} reembolsados` : ""}
            </p>
            <Pedidos pessoa={pessoa} />
          </div>
          {pessoa.user_id && (
            <div data-compra-extrato>
              <p className="pb-1 text-sm text-text-muted">Extrato da party</p>
              <Extrato userId={pessoa.user_id} teste={teste} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}
