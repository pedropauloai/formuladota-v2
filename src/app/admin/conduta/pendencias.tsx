"use client";

// A fila do PPA: por partida, cada jogador com as denúncias (quem denunciou e o texto: só o admin vê) e as evidências
// do dado. Aplicar grava a punição do degrau escolhido (o sugerido é o próximo da escada); descartar arquiva tudo.

import { useState, useTransition } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { UserAvatar } from "@/components/ui/avatar";
import { plate } from "@/components/v2";
import type { EvidenciaAdmin, PendenciaJogador, PendenciaPartida } from "@/lib/conduta/admin";
import { MOTIVOS, type Degrau, type Motivo } from "@/lib/conduta/regras";
import { ROTULO_MOTIVO, ROTULO_SAIDA, textoDoDegrau } from "@/lib/conduta/rotulos";
import { aplicarPunicao, descartarPendencia } from "./actions";

const campo = "rounded-sm border border-border-strong bg-bg-deep px-2 py-1.5 text-sm text-text-display";
const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "");
const tempo = (s: unknown) => (typeof s === "number" ? `${s < 0 ? "-" : ""}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}` : "");

function Evidencia({ e }: { e: EvidenciaAdmin }) {
  const d = e.detalhe;
  const marca = e.automatica ? "pune sozinha" : "para você decidir";
  if (e.tipo === "chat" && Array.isArray(d.mensagens)) {
    const mensagens = d.mensagens as { tempo?: unknown; texto?: unknown; palavras?: unknown }[];
    return (
      <li data-conduta-evidencia="chat">
        <span className="text-text-muted">Chat com palavra da lista ({marca}):</span>
        <ul className="mt-1 space-y-0.5 pl-3">
          {mensagens.map((m, i) => (
            <li key={i} className="font-mono text-xs text-text-body">
              [{tempo(m.tempo)}] {String(m.texto ?? "")}{" "}
              <span className="text-brand-text">({Array.isArray(m.palavras) ? m.palavras.join(", ") : ""})</span>
            </li>
          ))}
        </ul>
      </li>
    );
  }
  let texto: string = ROTULO_MOTIVO[e.motivo];
  if (e.tipo === "saida_valve" && typeof d.saida === "number") texto = `A Valve marcou: ${ROTULO_SAIDA[d.saida] ?? `saída ${d.saida}`}`;
  if (e.tipo === "desconexao" && typeof d.segundos === "number") texto = `${Math.round(d.segundos / 60)} min fora da partida em ${String(d.quedas ?? 1)} queda(s)`;
  if (e.tipo === "venda_itens" && typeof d.ouro === "number") texto = `${d.ouro.toLocaleString("pt-BR")} de ouro vendendo itens`;
  return (
    <li data-conduta-evidencia={e.tipo}>
      {texto} <span className="text-text-muted">({marca})</span>
    </li>
  );
}

function Jogador({ lobbyId, j, degraus }: { lobbyId: string; j: PendenciaJogador; degraus: Degrau[] }) {
  const [motivo, setMotivo] = useState<Motivo>(j.motivoSugerido);
  const [degrau, setDegrau] = useState(j.degrauSugerido);
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, comecar] = useTransition();
  const agir = (fn: () => Promise<{ ok: true } | { ok: false; erro: string }>) =>
    comecar(async () => {
      const r = await fn();
      setErro(r.ok ? null : r.erro);
    });
  return (
    <li className="space-y-3 rounded-md border border-border-subtle bg-bg-base p-4" data-conduta-pendencia={j.userId}>
      <div className="flex items-center gap-3">
        <UserAvatar src={j.pessoa.avatar ?? undefined} alt="" fallback={j.pessoa.nome.slice(0, 2).toUpperCase()} size="sm" />
        <span className="font-semibold text-text-display">{j.pessoa.nome}</span>
      </div>
      <div className="grid gap-4 text-sm md:grid-cols-2">
        <div>
          <h4 className="text-xs uppercase tracking-wide text-text-muted">Denúncias ({j.denuncias.length})</h4>
          <ul className="mt-1 space-y-1">
            {j.denuncias.map((d) => (
              <li key={d.id} data-conduta-denuncia={d.motivo}>
                <span className="font-semibold text-text-display">{ROTULO_MOTIVO[d.motivo]}</span>
                <span className="text-text-muted"> · {d.denunciante.nome}</span>
                {d.texto && <span className="block text-text-body">“{d.texto}”</span>}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs uppercase tracking-wide text-text-muted">Evidências ({j.evidencias.length})</h4>
          <ul className="mt-1 space-y-1">
            {j.evidencias.map((e) => (
              <Evidencia key={e.id} e={e} />
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={motivo} onChange={(e) => setMotivo(e.target.value as Motivo)} className={campo} aria-label="Motivo" data-conduta-aplicar-motivo="">
          {MOTIVOS.map((m) => (
            <option key={m} value={m}>
              {ROTULO_MOTIVO[m]}
            </option>
          ))}
        </select>
        <select value={degrau} onChange={(e) => setDegrau(Number(e.target.value))} className={campo} aria-label="Degrau" data-conduta-aplicar-degrau="">
          {degraus.map((d) => (
            <option key={d.degrau} value={d.degrau}>
              {d.degrau}. {textoDoDegrau(d)}
              {d.degrau === j.degrauSugerido ? " (próximo da escada)" : ""}
            </option>
          ))}
        </select>
        <input
          value={nota}
          maxLength={500}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Nota que o jogador vê (opcional)"
          className={`${campo} min-w-56 flex-1`}
          data-conduta-aplicar-nota=""
        />
        <button
          type="button"
          disabled={pendente}
          onClick={() => agir(() => aplicarPunicao({ lobbyId, userId: j.userId, motivo, degrau, observacao: nota }))}
          className={plate({ kind: "brand", small: true })}
          data-conduta-aplicar=""
        >
          <Check size={12} aria-hidden="true" />
          Aplicar
        </button>
        <button
          type="button"
          disabled={pendente}
          onClick={() => agir(() => descartarPendencia({ lobbyId, userId: j.userId }))}
          className={plate({ kind: "ghost", small: true })}
          data-conduta-descartar=""
        >
          <X size={12} aria-hidden="true" />
          Descartar
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-sm text-error">
          {erro}
        </p>
      )}
    </li>
  );
}

export function Pendencias({ partidas, degraus }: { partidas: PendenciaPartida[]; degraus: Degrau[] }) {
  if (partidas.length === 0) return <p className="text-sm text-text-muted">Nada pendente.</p>;
  return (
    <ul className="space-y-6">
      {partidas.map((p) => (
        <li key={p.lobbyId} className="space-y-3" data-conduta-partida-admin={p.lobbyId}>
          <h3 className="flex flex-wrap items-center gap-2 text-sm text-text-body">
            <span className="font-display font-bold uppercase tracking-wide text-text-display">Partida {p.dotaMatchId ?? p.lobbyId.slice(0, 8)}</span>
            <span className="text-text-muted">{quando(p.fim)}</span>
            {p.dotaMatchId && (
              <Link href={`/partida/historico/${p.dotaMatchId}`} className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text-display">
                placar <ExternalLink size={11} aria-hidden="true" />
              </Link>
            )}
          </h3>
          <ul className="space-y-3">
            {p.jogadores.map((j) => (
              <Jogador key={j.userId} lobbyId={p.lobbyId} j={j} degraus={degraus} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
