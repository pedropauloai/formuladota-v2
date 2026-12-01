// Gráfico de área com sinal, em SVG puro: acima do zero (verde) é vantagem dos Iluminados, abaixo (vermelho) dos
// Temidos. Usado na vantagem de ouro e de XP e na chance de vitória. Sem estado; o pico e os minutos ficam em HTML
// por cima do desenho, que estica para a largura sem deformar o texto.

import { useTranslations } from "next-intl";
import { MinuteAxis } from "./minute-axis";

interface SignedAreaChartProps {
  /** Nome único na página: identifica o degradê do desenho. */
  id: string;
  /** O que o gráfico mostra, para o leitor de tela (o título do painel). */
  label: string;
  /** Valores por minuto (o índice é o minuto). */
  data: number[];
  /** Unidade do valor (ex.: "ouro"). */
  unit?: string;
  /** Formata o valor do pico (ex.: 12000 vira "12k"). */
  format?: (n: number) => string;
  height?: number;
}

const W = 800;

function defaultFormat(n: number): string {
  if (Math.abs(n) >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

function paths(data: number[], height: number) {
  const maxAbs = Math.max(1, ...data.map((v) => Math.abs(v)));
  const n = data.length;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => height / 2 - (v / maxAbs) * (height / 2 - 6);
  const mid = (height / 2).toFixed(1);
  return {
    line: data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" "),
    area: `M ${x(0).toFixed(1)},${mid} ${data.map((v, i) => `L ${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} L ${x(n - 1).toFixed(1)},${mid} Z`,
    ticks: Array.from({ length: Math.ceil(n / 5) }, (_, k) => x(k * 5)),
  };
}

export function SignedAreaChart({ id, label, data, unit, format = defaultFormat, height = 180 }: SignedAreaChartProps) {
  const t = useTranslations("scoreboard");
  if (data.length < 2) {
    return <p className="flex h-32 items-center justify-center font-body text-sm text-text-faded">{t("graphNoSeries")}</p>;
  }
  const { line, area, ticks } = paths(data, height);
  const peak = data.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
  const gradient = `vantagem-${id}`;
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={label} className="block">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopOpacity="0.45" style={{ stopColor: "var(--color-play-primary)" }} />
            <stop offset="50%" stopOpacity="0.05" style={{ stopColor: "var(--color-play-primary)" }} />
            <stop offset="50%" stopOpacity="0.05" style={{ stopColor: "var(--color-brand-primary)" }} />
            <stop offset="100%" stopOpacity="0.45" style={{ stopColor: "var(--color-brand-primary)" }} />
          </linearGradient>
        </defs>
        {ticks.map((tx) => (
          <line key={tx} x1={tx} y1={0} x2={tx} y2={height} stroke="var(--color-border-strong)" strokeOpacity="0.5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={area} fill={`url(#${gradient})`} />
        <line x1={0} y1={height / 2} x2={W} y2={height / 2} stroke="var(--color-text-faded)" strokeOpacity="0.6" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <polyline points={line} fill="none" stroke="var(--color-text-display)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className={`pointer-events-none absolute right-2 font-display text-xs font-semibold uppercase tracking-[0.1em] text-text-muted ${peak >= 0 ? "top-1" : "bottom-6"}`}>
        {t("graphPeak", { value: `${format(peak)}${unit ? ` ${unit}` : ""}` })}
      </figcaption>
      <MinuteAxis minutes={data.length} />
    </figure>
  );
}
