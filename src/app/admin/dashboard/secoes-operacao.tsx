// Blocos de operação do painel: o que espera o PPA, a fila da party, as lives, a comunidade (cadastros e
// salas de voz) e, com a busca religada, a fila competitiva.

import { AlertTriangle, CalendarClock, ChevronRight, QrCode, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { contagem, duracao } from "@/lib/admin/painel/periodo";
import type { Pendencia } from "@/lib/admin/painel/pendencias";
import type { Comunidade, Operacao } from "@/lib/admin/painel/tipos";
import { cn } from "@/lib/utils";
import { Bloco, Numero } from "./pecas";

const ICONE: Record<Pendencia["chave"], typeof AlertTriangle> = {
  sem_aviso: AlertTriangle,
  sem_entrega: AlertTriangle,
  fila: Users,
  agenda: CalendarClock,
  pix_aberto: QrCode,
};

export function ParaResolver({ itens, className }: { itens: Pendencia[]; className?: string }) {
  return (
    <Bloco titulo="Para resolver" className={className} id="pendencias">
      {itens.length === 0 ? (
        <p className="text-[15px] text-text-muted">Nada esperando você.</p>
      ) : (
        <ul className="-mx-2 space-y-1">
          {itens.map((item) => {
            const Icone = ICONE[item.chave];
            return (
              <li key={item.chave}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-sm px-2 py-2.5 text-[15px] text-text-body transition-colors hover:bg-white/[0.04] hover:text-text-display"
                  data-painel-pendencia={item.chave}
                >
                  <Icone size={18} aria-hidden="true" className={cn("shrink-0", item.tom === "acao" ? "text-warning" : "text-text-muted")} />
                  <span className="min-w-0 flex-1">{item.texto}</span>
                  <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-faded transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Bloco>
  );
}

export function FilaDaParty({ operacao, className }: { operacao: Operacao; className?: string }) {
  return (
    <Bloco titulo="Fila da party" className={className} id="fila" atalho={{ href: "/admin/loja/fila", texto: "Mesa" }}>
      <div className="grid grid-cols-3 gap-4">
        <Numero valor={String(operacao.fila.pessoas)} rotulo={operacao.fila.pessoas === 1 ? "pessoa na fila" : "pessoas na fila"} />
        <Numero valor={String(operacao.fila.partidas)} rotulo="partidas a jogar" tom="ouro" />
        <Numero valor={String(operacao.jogadas)} rotulo="jogadas no período" />
      </div>
    </Bloco>
  );
}

export function Lives({ operacao, className }: { operacao: Operacao; className?: string }) {
  const { lives } = operacao;
  return (
    <Bloco titulo="Lives" className={className} id="lives">
      <div className="grid grid-cols-3 gap-4">
        <Numero valor={String(lives.quantas)} rotulo={lives.quantas === 1 ? "live no período" : "lives no período"} />
        <Numero valor={duracao(lives.minutos)} rotulo="no ar" />
        <Numero valor={String(lives.partidas)} rotulo={lives.partidas === 1 ? "partida da party" : "partidas da party"} />
      </div>
    </Bloco>
  );
}

export function ComunidadeBloco({ comunidade, salaVoz, className }: { comunidade: Comunidade; salaVoz: boolean; className?: string }) {
  const { voz, uso } = comunidade;
  const gb = uso?.bytes_30d != null ? uso.bytes_30d / 1e9 : null;
  const fracao = gb != null && uso ? Math.min(1, gb / uso.teto_gb) : 0;
  return (
    <Bloco titulo="Comunidade" className={className} id="comunidade" atalho={salaVoz ? { href: "/admin/salas", texto: "Salas" } : undefined}>
      <div className="grid grid-cols-3 gap-4">
        <Numero valor={String(comunidade.cadastros)} rotulo={comunidade.cadastros === 1 ? "cadastro" : "cadastros"} />
        <Numero valor={String(voz.pessoas)} rotulo={`em voz, ${contagem(voz.sessoes, "entrada", "entradas")}`} />
        <Numero valor={duracao(voz.minutos)} rotulo="de voz" />
      </div>
      {gb != null && uso && (
        <div className="mt-5">
          <p className="flex justify-between text-sm text-text-muted">
            <span>Tráfego das salas em 30 dias</span>
            <span className="tabular-nums">
              {gb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de {uso.teto_gb} GB
            </span>
          </p>
          <div className="mt-1.5 h-1 rounded-full bg-white/[0.05]">
            <div className={cn("h-1 rounded-full", fracao >= 0.8 ? "bg-warning" : "bg-text-muted")} style={{ width: `${Math.max(fracao * 100, 0.5)}%` }} />
          </div>
        </div>
      )}
    </Bloco>
  );
}

export function FilaCompetitiva({ partidas, salas, className }: { partidas: number; salas: number; className?: string }) {
  return (
    <Bloco titulo="Fila competitiva" className={className} id="competitiva" atalho={{ href: "/admin/partidas", texto: "Partidas" }}>
      <div className="grid grid-cols-2 gap-4">
        <Numero valor={String(partidas)} rotulo="partidas realizadas" />
        <Numero valor={String(salas)} rotulo="salas criadas" />
      </div>
    </Bloco>
  );
}
