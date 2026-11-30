// Períodos do painel do admin, contados no fuso de Brasília (UTC-3 o ano todo desde 2019). Regra pura.

export const PERIODOS = [
  { chave: "hoje", rotulo: "Hoje" },
  { chave: "7d", rotulo: "7 dias" },
  { chave: "30d", rotulo: "30 dias" },
  { chave: "mes", rotulo: "Este mês" },
  { chave: "mes-passado", rotulo: "Mês passado" },
  { chave: "lancamento", rotulo: "Desde 06/11" },
] as const;

export type ChavePeriodo = (typeof PERIODOS)[number]["chave"];

export interface Periodo {
  chave: ChavePeriodo;
  rotulo: string;
  desde: Date;
  ate: Date;
  /** Desde a abertura da loja não existe período anterior para comparar. */
  comparar: boolean;
}

const BRASILIA_MS = 3 * 3600_000;
/** 06/11/2026, meia-noite de Brasília: o primeiro dia com visita contada na loja. */
const LANCAMENTO = new Date(Date.UTC(2026, 10, 6) + BRASILIA_MS);
const PADRAO = PERIODOS[2];

/** Meia-noite de Brasília do dia de `agora`, andando `dias`. */
function meiaNoite(agora: Date, dias = 0): Date {
  const local = new Date(agora.getTime() - BRASILIA_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dias) + BRASILIA_MS);
}

/** Dia 1 do mês de `agora` em Brasília, andando `meses`. */
function inicioDoMes(agora: Date, meses = 0): Date {
  const local = new Date(agora.getTime() - BRASILIA_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + meses, 1) + BRASILIA_MS);
}

export function resolverPeriodo(chave: string | undefined, agora: Date): Periodo {
  const def = PERIODOS.find((p) => p.chave === chave) ?? PADRAO;
  const base = { chave: def.chave, rotulo: def.rotulo, ate: agora, comparar: true };
  switch (def.chave) {
    case "hoje":
      return { ...base, desde: meiaNoite(agora) };
    case "7d":
      return { ...base, desde: meiaNoite(agora, -6) };
    case "30d":
      return { ...base, desde: meiaNoite(agora, -29) };
    case "mes":
      return { ...base, desde: inicioDoMes(agora) };
    case "mes-passado":
      return { ...base, desde: inicioDoMes(agora, -1), ate: inicioDoMes(agora) };
    case "lancamento":
      return { ...base, desde: LANCAMENTO, comparar: false };
  }
}

/** "2026-11-26" vira "26/11", o rótulo do eixo do dia a dia. */
export function rotuloDia(dia: string): string {
  const [, mes, d] = dia.split("-");
  return `${d}/${mes}`;
}

/** Minutos como "16h26" (ou "45 min" abaixo de uma hora). */
export function duracao(minutos: number): string {
  const m = Math.max(0, Math.round(minutos));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}

/** "1 pedido", "2 pedidos": o plural de quem conta. */
export function contagem(n: number, singular: string, plural: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? singular : plural}`;
}
