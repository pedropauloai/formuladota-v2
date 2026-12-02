// A mediana de cada número do herói (o percentil 50 de /benchmarks da OpenDota), que dá o custo em ouro do erro de
// ouro por minuto no relatório. É de todas as medalhas: a OpenDota não separa por faixa. Regra pura.

import { STATS_MEDIANA, type StatMediana } from "./relatorio/tipos";

export function lerMedianas(raw: unknown): Partial<Record<StatMediana, number>> | null {
  const result = (raw as { result?: Record<string, unknown> } | null)?.result;
  if (!result || typeof result !== "object") return null;
  const out: Partial<Record<StatMediana, number>> = {};
  for (const stat of STATS_MEDIANA) {
    const lista = Array.isArray(result[stat]) ? (result[stat] as { percentile?: unknown; value?: unknown }[]) : [];
    const meio = lista.find((p) => p.percentile === 0.5);
    if (typeof meio?.value === "number" && Number.isFinite(meio.value)) out[stat] = meio.value;
  }
  return Object.keys(out).length > 0 ? out : null;
}
