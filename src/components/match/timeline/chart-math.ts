// Contas do desenho da linha do tempo: a escala do tempo (segundo → pixel), as marcas redondas do eixo e o
// caminho de cada linha. Sem estado e sem React.

export interface TimeScale {
  width: number;
  left: number;
  right: number;
  /** O primeiro segundo do domínio (o começo do pré-jogo, negativo, ou 0). */
  start: number;
  end: number;
  xOf: (t: number) => number;
  tOf: (x: number) => number;
}

export function timeScale(width: number, start: number, end: number, left: number, right: number): TimeScale {
  const span = Math.max(1, width - left - right);
  const range = Math.max(1, end - start);
  return {
    width,
    left,
    right,
    start,
    end,
    xOf: (t) => left + ((Math.max(start, Math.min(end, t)) - start) / range) * span,
    tOf: (x) => Math.round(start + Math.max(0, Math.min(1, (x - left) / span)) * range),
  };
}

/** Os minutos marcados no eixo: de 5 em 5 quando cabe, senão de 10 em 10. */
export function minuteTicks(scale: TimeScale): number[] {
  const perMinute = (scale.width - scale.left - scale.right) / Math.max(1, scale.end / 60);
  const step = perMinute * 5 >= 56 ? 300 : 600;
  const out: number[] = [];
  for (let t = 0; t <= scale.end; t += step) out.push(t);
  return out;
}

/** As marcas de 10 em 10 minutos que atravessam o gráfico e as faixas (pedido do PPA, 01/12/2026). */
export function tenMinuteMarks(end: number): number[] {
  const out: number[] = [];
  for (let t = 600; t <= end; t += 600) out.push(t);
  return out;
}

/** Passo redondo (1, 2, 2,5 ou 5 vezes uma potência de 10) para uns 4 traços no eixo. */
function niceStep(range: number, target: number): number {
  const raw = range / Math.max(1, target);
  const power = 10 ** Math.floor(Math.log10(Math.max(1e-9, raw)));
  const unit = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10;
  return unit * power;
}

export function valueTicks(min: number, max: number, target = 4): number[] {
  if (max <= min) return [min];
  const step = niceStep(max - min, target);
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

/** O domínio do eixo de valor: de 0 (ou do menor valor) até o maior, com um respiro em cima. */
export function valueDomain(rows: readonly (readonly number[])[], signed: boolean): [number, number] {
  let lo = 0;
  let hi = 1;
  for (const row of rows) for (const v of row) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (signed) {
    const abs = Math.max(Math.abs(lo), Math.abs(hi), 1) * 1.08;
    return [-abs, abs];
  }
  return [lo, hi * 1.06];
}

/** O caminho de uma série por minuto, até o segundo `until` (a corrida só desenha o que já aconteceu). */
export function seriesPath(values: readonly number[], scale: TimeScale, y: (v: number) => number, until = Infinity): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) {
    const t = i * 60;
    if (t > until) {
      const prev = values[i - 1] ?? 0;
      const next = values[i] ?? prev;
      const k = (until - (i - 1) * 60) / 60;
      parts.push(`L${scale.xOf(until).toFixed(1)},${y(prev + (next - prev) * k).toFixed(1)}`);
      break;
    }
    parts.push(`${i === 0 ? "M" : "L"}${scale.xOf(t).toFixed(1)},${y(values[i] ?? 0).toFixed(1)}`);
  }
  return parts.join("");
}
