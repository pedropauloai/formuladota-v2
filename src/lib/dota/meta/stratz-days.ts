// STRATZ GraphQL: vitórias e partidas por dia, herói e função, numa faixa de medalha (Imortal sozinho, ou as
// duas medalhas da faixa juntas, que a STRATZ soma numa linha só). O Imortal é a medalha inteira, sem as
// partidas de 8.500+ que a Valve esconde das APIs desde 2025. Um pedido só, com um apelido por função; o winDay
// devolve até 30 dias fechados em UTC, com cerca de 1 dia de atraso. A chamada passa pelo stratz-fetch (a nova
// tentativa do 403 que às vezes vem da rede da Cloudflare).

import { serverEnv } from "@/lib/env";
import { fetchStratzQuery } from "../stratz-fetch";
import { stratzBrackets, type Faixa } from "../hero-meta/faixas";
import { POSITIONS, groupWinDays, type MetaDay } from "./days";

/** O máximo que o winDay devolve (medido em 24/11/2026: take 40 trouxe 30 dias). */
export const STRATZ_MAX_DAYS = 30;

export function faixaDaysQuery(faixa: Faixa, take: number): string {
  const brackets = stratzBrackets(faixa).join(", ");
  const aliases = POSITIONS.map(
    (p) => `p${p}: winDay(take: ${take}, bracketIds: [${brackets}], positionIds: [POSITION_${p}]) { day heroId matchCount winCount }`
  ).join(" ");
  return `{ heroStats { ${aliases} } }`;
}

/** Dia a dia das 5 funções na faixa. Lança em qualquer falha (HTTP, GraphQL ou resposta vazia). */
export async function queryFaixaDays(faixa: Faixa, take = STRATZ_MAX_DAYS): Promise<MetaDay[]> {
  const token = serverEnv.STRATZ_API_KEY;
  if (!token) throw new Error("STRATZ_API_KEY ausente");
  const { body } = await fetchStratzQuery(token, faixaDaysQuery(faixa, take));
  const heroStats = (body as { data?: { heroStats?: Record<string, unknown> } }).data?.heroStats ?? {};
  const days = groupWinDays(Object.fromEntries(POSITIONS.map((p) => [p, heroStats[`p${p}`]])));
  if (days.length === 0) throw new Error("STRATZ devolveu o dia a dia vazio");
  return days;
}
