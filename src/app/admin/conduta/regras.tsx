"use client";

// As regras da conduta em uma tela: a escada de degraus (com o degrau em que começa cada saída que pune sozinha), os
// prazos, a tolerância, o aviso da fila (com o canal do Discord) e a lista de palavras do chat. Tudo passa pela
// validação da ação e pelas checagens da tabela.

import { useState, useTransition } from "react";
import { Minus, Plus, Save } from "lucide-react";
import { plate } from "@/components/v2";
import type { ConfigCompleta } from "@/lib/conduta/dados";
import { PUNICOES, type Degrau, type Punicao } from "@/lib/conduta/regras";
import { ROTULO_PUNICAO } from "@/lib/conduta/rotulos";
import { salvarPalavras, salvarRegras } from "./actions";

const campo = "rounded-sm border border-border-strong bg-bg-deep px-2 py-1.5 text-sm text-text-display";
const numero = `${campo} w-24 tabular-nums`;

type Linha = { punicao: Punicao; partidas: number | null; dias: number | null };

function Numero({ rotulo, valor, onChange, min, max, dados }: { rotulo: string; valor: number; onChange: (n: number) => void; min: number; max: number; dados: string }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-text-body">
      <span>{rotulo}</span>
      <input type="number" value={valor} min={min} max={max} onChange={(e) => onChange(Number(e.target.value))} className={numero} data-conduta-regra={dados} />
    </label>
  );
}

function Inicial({ rotulo, valor, onChange, escada, dados }: { rotulo: string; valor: number; onChange: (n: number) => void; escada: Linha[]; dados: string }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-text-body">
      <span>{rotulo}</span>
      <select value={Math.min(valor, escada.length)} onChange={(e) => onChange(Number(e.target.value))} className={campo} data-conduta-inicial={dados}>
        {escada.map((d, i) => (
          <option key={i} value={i + 1}>
            {i + 1}. {ROTULO_PUNICAO[d.punicao]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Regras({ config, degraus, canais, palavras }: { config: ConfigCompleta; degraus: Degrau[]; canais: { id: string; nome: string }[]; palavras: string[] }) {
  const [escada, setEscada] = useState<Linha[]>(degraus.map(({ punicao, partidas, dias }) => ({ punicao, partidas, dias })));
  const [c, setC] = useState(config);
  const [texto, setTexto] = useState(palavras.join("\n"));
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendente, comecar] = useTransition();
  const muda = <K extends keyof ConfigCompleta>(k: K) => (v: ConfigCompleta[K]) => setC((x) => ({ ...x, [k]: v }));
  const mudaDegrau = (i: number, parte: Partial<Linha>) => setEscada((e) => e.map((d, j) => (j === i ? { ...d, ...parte } : d)));
  const salvar = () =>
    comecar(async () => {
      const r = await salvarRegras({
        degraus: escada,
        janelaDegrausDias: c.janelaDegrausDias,
        toleranciaDias: c.toleranciaDias,
        toleranciaAbandonoClicado: c.toleranciaAbandonoClicado,
        desconexaoMinimaSegundos: c.desconexaoMinimaSegundos,
        vendaItensMinima: c.vendaItensMinima,
        denunciaJanelaHoras: c.denunciaJanelaHoras,
        baixaPrioridadeTetoDias: c.baixaPrioridadeTetoDias,
        avisoFilaMinimo: c.avisoFilaMinimo,
        avisoFilaIntervaloMinutos: c.avisoFilaIntervaloMinutos,
        canalAvisoId: c.canalAvisoId,
        // Escada encurtada leva o degrau inicial junto para o último degrau que sobrou.
        degrauInicialAbandonoClicado: Math.min(c.degrauInicialAbandonoClicado, escada.length),
        degrauInicialAfk: Math.min(c.degrauInicialAfk, escada.length),
        degrauInicialAbandonoQueda: Math.min(c.degrauInicialAbandonoQueda, escada.length),
      });
      setAviso(r.ok ? "Regras salvas." : r.erro);
    });

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <section className="space-y-3" data-conduta-escada={escada.length}>
        <h3 className="font-display text-sm font-bold uppercase tracking-wide text-text-display">Degraus</h3>
        <ol className="space-y-2">
          {escada.map((d, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-5 tabular-nums text-text-muted">{i + 1}.</span>
              <select
                value={d.punicao}
                onChange={(e) => {
                  const p = e.target.value as Punicao;
                  mudaDegrau(i, { punicao: p, partidas: p === "baixa_prioridade" ? (d.partidas ?? 3) : null, dias: p === "suspensao" ? (d.dias ?? 7) : null });
                }}
                className={campo}
                aria-label={`Punição do degrau ${i + 1}`}
              >
                {PUNICOES.map((p) => (
                  <option key={p} value={p}>
                    {ROTULO_PUNICAO[p]}
                  </option>
                ))}
              </select>
              {d.punicao === "baixa_prioridade" && (
                <label className="flex items-center gap-1 text-text-body">
                  <input type="number" min={1} max={100} value={d.partidas ?? 3} onChange={(e) => mudaDegrau(i, { partidas: Number(e.target.value) })} className={numero} />
                  partidas
                </label>
              )}
              {d.punicao === "suspensao" && (
                <label className="flex items-center gap-1 text-text-body">
                  <input type="number" min={1} max={3650} value={d.dias ?? 7} onChange={(e) => mudaDegrau(i, { dias: Number(e.target.value) })} className={numero} />
                  dias
                </label>
              )}
            </li>
          ))}
        </ol>
        <div className="flex gap-2">
          <button type="button" disabled={escada.length >= 10} onClick={() => setEscada((e) => [...e, { punicao: "banimento", partidas: null, dias: null }])} className={plate({ kind: "ghost", small: true })}>
            <Plus size={12} aria-hidden="true" />
            Degrau
          </button>
          <button type="button" disabled={escada.length <= 1} onClick={() => setEscada((e) => e.slice(0, -1))} className={plate({ kind: "ghost", small: true })}>
            <Minus size={12} aria-hidden="true" />
            Último degrau
          </button>
        </div>
        <div className="space-y-2 pt-2">
          <Inicial rotulo="Abandono de propósito começa em" valor={c.degrauInicialAbandonoClicado} onChange={muda("degrauInicialAbandonoClicado")} escada={escada} dados="abandono-clicado" />
          <Inicial rotulo="AFK começa em" valor={c.degrauInicialAfk} onChange={muda("degrauInicialAfk")} escada={escada} dados="afk" />
          <Inicial rotulo="Abandono por queda repetido começa em" valor={c.degrauInicialAbandonoQueda} onChange={muda("degrauInicialAbandonoQueda")} escada={escada} dados="abandono-queda" />
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold uppercase tracking-wide text-text-display">Prazos e tolerância</h3>
        <Numero rotulo="Escada lembra (dias)" valor={c.janelaDegrausDias} onChange={muda("janelaDegrausDias")} min={1} max={3650} dados="janela" />
        <Numero rotulo="Abandono isolado em (dias)" valor={c.toleranciaDias} onChange={muda("toleranciaDias")} min={0} max={365} dados="tolerancia" />
        <label className="flex items-center justify-between gap-3 text-sm text-text-body">
          <span>Tolerância também para quem clicou em abandonar</span>
          <input type="checkbox" checked={c.toleranciaAbandonoClicado} onChange={(e) => muda("toleranciaAbandonoClicado")(e.target.checked)} />
        </label>
        <Numero rotulo="Desconexão vira aviso a partir de (segundos)" valor={c.desconexaoMinimaSegundos} onChange={muda("desconexaoMinimaSegundos")} min={1} max={3600} dados="desconexao" />
        <Numero rotulo="Venda de itens vira evidência a partir de (ouro)" valor={c.vendaItensMinima} onChange={muda("vendaItensMinima")} min={1} max={1_000_000} dados="venda" />
        <Numero rotulo="Denúncia aberta por (horas)" valor={c.denunciaJanelaHoras} onChange={muda("denunciaJanelaHoras")} min={1} max={720} dados="janela-denuncia" />
        <label className="flex items-center justify-between gap-3 text-sm text-text-body">
          <span>Baixa prioridade acaba em (dias, vazio = só com as partidas)</span>
          <input
            type="number"
            min={1}
            max={365}
            value={c.baixaPrioridadeTetoDias ?? ""}
            onChange={(e) => muda("baixaPrioridadeTetoDias")(e.target.value === "" ? null : Number(e.target.value))}
            className={numero}
          />
        </label>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold uppercase tracking-wide text-text-display">Aviso da fila</h3>
        <Numero rotulo={`Avisa com (de ${c.avisoFilaTotal})`} valor={c.avisoFilaMinimo} onChange={muda("avisoFilaMinimo")} min={2} max={9} dados="aviso-minimo" />
        <Numero rotulo="No máximo um a cada (minutos)" valor={c.avisoFilaIntervaloMinutos} onChange={muda("avisoFilaIntervaloMinutos")} min={1} max={1440} dados="aviso-intervalo" />
        <label className="flex flex-col gap-1 text-sm text-text-body">
          <span>Canal do Discord</span>
          {canais.length > 0 ? (
            <select value={c.canalAvisoId ?? ""} onChange={(e) => muda("canalAvisoId")(e.target.value || null)} className={campo} data-conduta-canal="">
              <option value="">Nenhum (não avisa no Discord)</option>
              {canais.map((canal) => (
                <option key={canal.id} value={canal.id}>
                  #{canal.nome}
                </option>
              ))}
            </select>
          ) : (
            <input value={c.canalAvisoId ?? ""} onChange={(e) => muda("canalAvisoId")(e.target.value.trim() || null)} placeholder="ID do canal" className={campo} data-conduta-canal="" />
          )}
        </label>
      </section>

      <div className="flex items-center gap-3 xl:col-span-3">
        <button type="button" disabled={pendente} onClick={salvar} className={plate({ kind: "cta", small: true })} data-conduta-salvar-regras="">
          <Save size={12} aria-hidden="true" />
          Salvar regras
        </button>
        {aviso && (
          <span role="status" className="text-sm text-text-muted">
            {aviso}
          </span>
        )}
      </div>

      <section className="space-y-2 xl:col-span-3">
        <h3 className="font-display text-sm font-bold uppercase tracking-wide text-text-display">Palavras do chat ({texto.split("\n").filter((t) => t.trim()).length})</h3>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={8} className={`${campo} w-full font-mono`} aria-label="Uma palavra ou expressão por linha" data-conduta-palavras="" />
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            comecar(async () => {
              const r = await salvarPalavras(texto);
              setAviso(r.ok ? "Lista salva." : r.erro);
            })
          }
          className={plate({ kind: "ghost", small: true })}
        >
          <Save size={12} aria-hidden="true" />
          Salvar lista
        </button>
      </section>
    </div>
  );
}
