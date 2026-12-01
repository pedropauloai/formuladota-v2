// Leitores defensivos do JSON do OpenDota: partida antiga ou de outra versão do OpenDota chega com campos a menos.

export type Raw = Record<string, unknown>;

export function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function numberOr(value: unknown, fallback: number | null): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Um vetor de números (série por minuto); null quando o campo não veio. */
export function numbers(raw: Raw, key: string): number[] | null {
  const value = raw[key];
  if (!Array.isArray(value)) return null;
  return value.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : 0));
}

/** Um registro (lista de eventos) com só os objetos; null quando o campo não veio. */
export function records(raw: Raw, key: string): Raw[] | null {
  const value = raw[key];
  if (!Array.isArray(value)) return null;
  return value.filter(isRecord);
}

export function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** O segundo de um evento, arredondado. */
export function timeOf(entry: Raw): number | null {
  const t = numberOr(entry.time, null);
  return t === null ? null : Math.round(t);
}

/** Os segundos de um registro, em ordem. */
export function timesOf(raw: Raw, key: string): number[] | null {
  const list = records(raw, key);
  if (!list) return null;
  return list
    .map(timeOf)
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
}
