// Blocos de venda do painel: receita do período (o número que manda na tela), cada serviço da loja, o
// caminho de visita a pagamento e quem comprou.

import { ArrowRight } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import type { Periodo } from "@/lib/admin/painel/periodo";
import { contagem, rotuloDia } from "@/lib/admin/painel/periodo";
import type { Vendas } from "@/lib/admin/painel/tipos";
import { cn } from "@/lib/utils";
import { AreaDoDia, BarrasDoDia, type PontoDia } from "./graficos";
import { Bloco, Numero, pct, reais } from "./pecas";

export function Receita({ vendas, periodo, className }: { vendas: Vendas; periodo: Periodo; className?: string }) {
  const ticket = vendas.pedidos_pagos > 0 ? vendas.receita_cents / vendas.pedidos_pagos : 0;
  const pontos: PontoDia[] = vendas.por_dia.map((d) => ({
    rotulo: rotuloDia(d.dia),
    valor: d.receita_cents / 100,
    dica: d.pedidos > 0 ? `${reais(d.receita_cents)} em ${contagem(d.pedidos, "pedido", "pedidos")}` : "Sem venda",
  }));
  return (
    <Bloco titulo="Receita" className={className} id="receita" atalho={{ href: "/admin/loja/compras", texto: "Compras" }}>
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div>
          <p className="font-display-condensed text-[4.5rem] leading-[0.85] text-gold" data-painel-receita={vendas.receita_cents}>
            {reais(vendas.receita_cents)}
          </p>
          {periodo.comparar && <p className="mt-2 text-[15px] text-text-muted">{reais(vendas.anterior.receita_cents)} no período anterior</p>}
          {vendas.reembolsados > 0 && (
            <p className="mt-1 text-[15px] text-warning">
              {reais(vendas.reembolsado_cents)} {vendas.reembolsados === 1 ? "reembolsado" : "reembolsados"} ({contagem(vendas.reembolsados, "pedido", "pedidos")})
            </p>
          )}
          {vendas.doacoes > 0 && (
            <p className="mt-1 text-[15px] text-text-muted" data-painel-doacoes={vendas.doacoes_cents}>
              {reais(vendas.doacoes_cents)} em {contagem(vendas.doacoes, "doação", "doações")}, fora da receita
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-4 pb-1">
          <Numero valor={vendas.pedidos_pagos.toLocaleString("pt-BR")} rotulo={vendas.pedidos_pagos === 1 ? "pedido pago" : "pedidos pagos"} />
          <Numero
            valor={vendas.compradores.toLocaleString("pt-BR")}
            rotulo={`${vendas.compradores === 1 ? "comprador" : "compradores"}, ${contagem(vendas.compradores_novos, "novo", "novos")}`}
          />
          <Numero valor={reais(ticket)} rotulo="por pedido, em média" tom="ouro" />
        </div>
      </div>
      <div className="mt-6">
        <BarrasDoDia titulo="Receita por dia" pontos={pontos} dinheiro />
      </div>
    </Bloco>
  );
}

export function PorServico({ vendas, className }: { vendas: Vendas; className?: string }) {
  const maior = Math.max(1, ...vendas.por_servico.map((s) => s.receita_cents));
  return (
    <Bloco titulo="Por serviço" className={className} id="servicos" atalho={{ href: "/admin/loja", texto: "Loja" }}>
      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_7.5rem] gap-x-4 border-b border-white/[0.06] pb-2 text-sm text-text-faded">
        <span>Serviço</span>
        <span className="text-right">Pedidos</span>
        <span className="text-right">Receita</span>
      </div>
      <ul className="divide-y divide-white/[0.05]">
        {vendas.por_servico.map((s) => (
          <li key={s.slug} className="py-2.5" data-painel-servico={s.slug}>
            <div className={cn("grid grid-cols-[minmax(0,1fr)_4.5rem_7.5rem] items-baseline gap-x-4 text-[15px]", s.pedidos === 0 ? "text-text-faded" : "text-text-body")}>
              <span className="truncate">{s.titulo}</span>
              <span className="text-right tabular-nums">{s.pedidos}</span>
              <span className={cn("text-right tabular-nums", s.pedidos > 0 && "text-gold")}>{reais(s.receita_cents)}</span>
            </div>
            {s.receita_cents > 0 && (
              <div className="mt-1.5 h-1 rounded-full bg-white/[0.05]">
                <div className="h-1 rounded-full bg-gold" style={{ width: `${(s.receita_cents / maior) * 100}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Bloco>
  );
}

function Passo({ valor, rotulo, taxa }: { valor: number; rotulo: string; taxa?: string }) {
  return (
    <div className="min-w-0">
      <p className="font-display-condensed text-[2.25rem] leading-none text-text-display">{valor.toLocaleString("pt-BR")}</p>
      <p className="mt-1.5 text-sm text-text-muted">{rotulo}</p>
      {taxa && <p className="text-sm text-text-faded">{taxa}</p>}
    </div>
  );
}

export function Funil({ vendas, className }: { vendas: Vendas; className?: string }) {
  const { funil } = vendas;
  const seta = <ArrowRight size={18} aria-hidden="true" className="mt-3 shrink-0 text-text-faded" />;
  const pontos: PontoDia[] = vendas.por_dia.map((d) => ({ rotulo: rotuloDia(d.dia), valor: d.visitas, dica: contagem(d.visitas, "visita", "visitas") }));
  return (
    <Bloco titulo="Visitas e pedidos" className={className} id="funil" atalho={{ href: "/admin/loja", texto: "Origens" }}>
      <div className="flex items-start gap-4">
        <Passo valor={funil.visitas} rotulo={funil.visitas === 1 ? "visita" : "visitas"} />
        {seta}
        <Passo valor={funil.pedidos} rotulo={funil.pedidos === 1 ? "pedido" : "pedidos"} taxa={`${pct(funil.pedidos, funil.visitas)} das visitas`} />
        {seta}
        <Passo valor={funil.pagos} rotulo={funil.pagos === 1 ? "pago" : "pagos"} taxa={`${pct(funil.pagos, funil.pedidos)} dos pedidos`} />
      </div>
      {funil.expirados > 0 && (
        <p className="mt-3 text-[15px] text-text-muted">
          {contagem(funil.expirados, "Pix expirou", "Pix expiraram")} sem pagar ({reais(funil.expirado_cents)})
        </p>
      )}
      <div className="mt-auto pt-5">
        <AreaDoDia titulo="Visitas por dia" pontos={pontos} />
      </div>
    </Bloco>
  );
}

export interface CompradorTop {
  chave: string;
  nome: string;
  avatarUrl: string | null;
  receitaCents: number;
  pedidos: number;
}

export function Compradores({ vendas, top, className }: { vendas: Vendas; top: CompradorTop[]; className?: string }) {
  const voltaram = vendas.compradores - vendas.compradores_novos;
  return (
    <Bloco titulo="Compradores" className={className} id="compradores" atalho={{ href: "/admin/loja/compras", texto: "Todos" }}>
      <p className="text-[15px] text-text-muted">
        {contagem(vendas.compradores_novos, "novo", "novos")}, {voltaram} {voltaram === 1 ? "voltou" : "voltaram"}
      </p>
      {top.length === 0 ? (
        <p className="mt-4 text-[15px] text-text-faded">Ninguém comprou no período.</p>
      ) : (
        <ul className="mt-2 divide-y divide-white/[0.05]">
          {top.map((c) => (
            <li key={c.chave} className="flex items-center gap-3 py-2.5 text-[15px]" data-painel-comprador={c.chave}>
              <UserAvatar src={c.avatarUrl ?? undefined} alt="" fallback={c.nome.slice(0, 2).toUpperCase()} size="xs" />
              <span className="min-w-0 flex-1 truncate text-text-display">{c.nome}</span>
              <span className="shrink-0 tabular-nums text-gold">{reais(c.receitaCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </Bloco>
  );
}
