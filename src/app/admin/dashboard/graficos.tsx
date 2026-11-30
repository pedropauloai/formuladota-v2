"use client";

// Gráficos do dia a dia do painel (Recharts): uma série por gráfico, nunca dois eixos no mesmo. Receita em
// barras douradas, visitas em área clara. A dica de cada dia chega pronta do servidor (função não atravessa
// para o cliente), e a tabela escondida dá o mesmo número a quem não vê o gráfico.

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { eixo } from "@/lib/admin/painel/eixo";

export interface PontoDia {
  rotulo: string;
  /** Em reais no gráfico de dinheiro, para o eixo marcar números redondos. */
  valor: number;
  /** Texto da dica e da tabela, já formatado ("R$ 25,00 em 1 pedido"). */
  dica: string;
}

const GRADE = "color-mix(in oklab, var(--color-text-display) 7%, transparent)";
const EIXO = { stroke: "var(--color-text-faded)", fontSize: 12, fontFamily: "var(--font-sans)" };
const OURO = "var(--color-gold)";
const CLARO = "color-mix(in oklab, var(--color-text-display) 72%, transparent)";

function Dica({ active, payload }: { active?: boolean; payload?: Array<{ payload?: PontoDia }> }) {
  const ponto = payload?.[0]?.payload;
  if (!active || !ponto) return null;
  return (
    <div className="rounded-sm border border-white/10 bg-bg-elevated px-3 py-2 text-sm text-text-body shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
      <p className="text-text-muted">{ponto.rotulo}</p>
      <p className="text-text-display">{ponto.dica}</p>
    </div>
  );
}

function TabelaEscondida({ titulo, pontos }: { titulo: string; pontos: PontoDia[] }) {
  return (
    <table className="sr-only">
      <caption>{titulo}</caption>
      <tbody>
        {pontos.map((p) => (
          <tr key={p.rotulo}>
            <th scope="row">{p.rotulo}</th>
            <td>{p.dica}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Intervalo dos rótulos do eixo: no máximo uns 10 dias escritos, para não encavalar. */
const passo = (n: number) => (n <= 10 ? 0 : Math.ceil(n / 10) - 1);

export function BarrasDoDia({ titulo, pontos, dinheiro }: { titulo: string; pontos: PontoDia[]; dinheiro?: boolean }) {
  const formato = (v: number) => (dinheiro ? `R$ ${v.toLocaleString("pt-BR")}` : v.toLocaleString("pt-BR"));
  const { topo, marcas } = eixo(Math.max(0, ...pontos.map((p) => p.valor)));
  return (
    <figure className="h-[200px] w-full" data-painel-grafico={titulo}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pontos} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke={GRADE} vertical={false} />
          <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} interval={passo(pontos.length)} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={formato} domain={[0, topo]} ticks={marcas} />
          <Tooltip content={<Dica />} cursor={{ fill: "color-mix(in oklab, var(--color-text-display) 5%, transparent)" }} />
          <Bar dataKey="valor" fill={OURO} radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <TabelaEscondida titulo={titulo} pontos={pontos} />
    </figure>
  );
}

export function AreaDoDia({ titulo, pontos }: { titulo: string; pontos: PontoDia[] }) {
  const { topo, marcas } = eixo(Math.max(0, ...pontos.map((p) => p.valor)));
  return (
    <figure className="h-[150px] w-full" data-painel-grafico={titulo}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={pontos} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRADE} vertical={false} />
          <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} interval={passo(pontos.length)} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={40} domain={[0, topo]} ticks={marcas} />
          <Tooltip content={<Dica />} cursor={{ stroke: GRADE }} />
          <Area dataKey="valor" type="monotone" stroke={CLARO} strokeWidth={2} fill={CLARO} fillOpacity={0.12} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
      <TabelaEscondida titulo={titulo} pontos={pontos} />
    </figure>
  );
}
