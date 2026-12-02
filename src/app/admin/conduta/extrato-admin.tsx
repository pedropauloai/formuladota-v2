"use client";

// As últimas punições, automáticas e do PPA, com o prazo e o porquê; revogar exige o motivo, que fica gravado na
// linha (nada se apaga do extrato).

import { useState, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { UserAvatar } from "@/components/ui/avatar";
import type { LinhaAdmin } from "@/lib/conduta/admin";
import { ROTULO_MOTIVO, ROTULO_SAIDA, textoDoDegrau } from "@/lib/conduta/rotulos";
import { cn } from "@/lib/utils";
import { revogarPunicao } from "./actions";

const quando = (d: Date | null) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "");
const campo = "rounded-sm border border-border-strong bg-bg-deep px-2 py-1 text-xs text-text-display";

function porque(l: LinhaAdmin): string {
  const d = l.detalhe;
  const partes: string[] = [];
  if (l.fonte === "saida_valve" && typeof d.saida === "number") partes.push(`Valve: ${ROTULO_SAIDA[d.saida] ?? d.saida}`);
  if (l.fonte === "desconexao" && typeof d.segundos === "number") partes.push(`${Math.round(d.segundos / 60)} min fora`);
  if (l.origem === "admin" && typeof d.denuncias === "number") partes.push(`${d.denuncias} denúncia(s)`);
  if (l.tolerancia) partes.push("tolerância");
  if (l.punicao === "baixa_prioridade" && l.partidas) partes.push(`${l.cumpridas}/${l.partidas} cumpridas`);
  if (l.observacao) partes.push(`“${l.observacao}”`);
  return partes.join(" · ");
}

function Linha({ l }: { l: LinhaAdmin }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, comecar] = useTransition();
  const revogada = l.revogadoEm !== null;
  return (
    <tr className={cn("border-t border-border-subtle align-top", revogada && "opacity-60")} data-conduta-extrato-admin={l.punicao}>
      <td className="py-2 pr-3 tabular-nums text-text-muted">{quando(l.criadoEm)}</td>
      <td className="py-2 pr-3">
        <span className="inline-flex items-center gap-2">
          <UserAvatar src={l.pessoa.avatar ?? undefined} alt="" fallback={l.pessoa.nome.slice(0, 2).toUpperCase()} size="xs" />
          <span className="text-text-display">{l.pessoa.nome}</span>
        </span>
      </td>
      <td className="py-2 pr-3 font-semibold text-text-display">{textoDoDegrau(l)}</td>
      <td className="py-2 pr-3 text-text-body">{ROTULO_MOTIVO[l.motivo]}</td>
      <td className="py-2 pr-3 text-text-muted">{l.origem === "admin" ? "PPA" : "automática"}</td>
      <td className="py-2 pr-3">
        {l.dotaMatchId ? (
          <Link href={`/partida/historico/${l.dotaMatchId}`} className="text-text-body hover:underline">
            {l.dotaMatchId}
          </Link>
        ) : null}
      </td>
      <td className="py-2 pr-3 text-text-muted">{l.ate ? `até ${quando(l.ate)}` : ""}</td>
      <td className="py-2 pr-3 text-text-muted">{porque(l)}</td>
      <td className="py-2">
        {revogada ? (
          <span className="text-xs text-text-muted">revogada{l.revogadoMotivo ? `: ${l.revogadoMotivo}` : ""}</span>
        ) : aberto ? (
          <span className="flex flex-wrap items-center gap-1">
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} placeholder="Por que revogar" className={campo} data-conduta-revogar-motivo="" />
            <button
              type="button"
              disabled={pendente}
              onClick={() =>
                comecar(async () => {
                  const r = await revogarPunicao({ extratoId: l.id, userId: l.userId, motivo });
                  setErro(r.ok ? null : r.erro);
                })
              }
              className="rounded-sm border border-border-strong px-2 py-1 text-xs text-text-display hover:bg-bg-elevated"
              data-conduta-revogar-confirmar=""
            >
              Revogar
            </button>
            {erro && <span className="text-xs text-error">{erro}</span>}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="inline-flex items-center gap-1 rounded-sm border border-border-strong px-2 py-1 text-xs text-text-body hover:bg-bg-elevated hover:text-text-display"
            data-conduta-revogar=""
          >
            <Undo2 className="size-3" aria-hidden="true" />
            Revogar
          </button>
        )}
      </td>
    </tr>
  );
}

export function ExtratoAdmin({ linhas }: { linhas: LinhaAdmin[] }) {
  if (linhas.length === 0) return <p className="text-sm text-text-muted">Nenhuma punição ainda.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-text-muted">
            <th className="pb-2 pr-3 font-normal">Quando</th>
            <th className="pb-2 pr-3 font-normal">Jogador</th>
            <th className="pb-2 pr-3 font-normal">Punição</th>
            <th className="pb-2 pr-3 font-normal">Motivo</th>
            <th className="pb-2 pr-3 font-normal">Origem</th>
            <th className="pb-2 pr-3 font-normal">Partida</th>
            <th className="pb-2 pr-3 font-normal">Prazo</th>
            <th className="pb-2 pr-3 font-normal">Por quê</th>
            <th className="pb-2 font-normal" />
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <Linha key={l.id} l={l} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
