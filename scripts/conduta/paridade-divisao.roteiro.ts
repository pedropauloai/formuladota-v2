// Prova de que a divisão dos times no banco (liga_melhor_divisao, a que forma a partida) e a do TypeScript
// (src/lib/conduta/divisao.ts, a que os testes cobrem e a tela usa) escolhem igual: 200 cenários sorteados com semente
// fixa (forças, funções escolhidas, grupos e tamanhos de partida), e a força de cada medalha da Valve. Só lê.
// Rodar: pnpm conduta:paridade (a chave de serviço vem do .env.local, só na memória).

import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { FUNCOES, melhorDivisao, type JogadorFila } from "@/lib/conduta/divisao";
import { seedMmrFromRankTier } from "@/lib/mmr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Sorteio com semente (mulberry32): o mesmo conjunto de cenários a cada execução. */
function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MEDALHAS = [11, 15, 22, 25, 33, 35, 41, 45, 51, 53, 55, 61, 64, 71, 73, 75, 80];

function cenario(r: () => number, i: number): JogadorFila[] {
  const n = i % 10 === 0 ? [2, 4, 6][i % 3]! : 10;
  const jogadores: JogadorFila[] = Array.from({ length: n }, (_, k) => {
    // Medalha sorteada (às vezes repetida, para cair no desempate) e de 1 a 5 funções.
    const forca = seedMmrFromRankTier(MEDALHAS[Math.floor(r() * MEDALHAS.length)]!) ?? 1000;
    const roles = FUNCOES.filter(() => r() < 0.55);
    return { entryId: `e${k}`, userId: `u${k}`, roles: roles.length ? roles : [FUNCOES[Math.floor(r() * 5)]!], forca, unidade: `e${k}` };
  });
  // Grupos de 2 ou 3 colados na ordem da fila, como a fila junta a party.
  for (let k = 0; k < n - 1; k++) {
    if (r() < 0.12) {
      const tam = r() < 0.7 ? 2 : 3;
      for (let j = k; j < Math.min(n, k + tam); j++) jogadores[j]!.unidade = `g${k}`;
      k += tam;
    }
  }
  return jogadores;
}

const paraBanco = (j: JogadorFila[]) => j.map((x) => ({ entry_id: x.entryId, user_id: x.userId, roles: x.roles, forca: x.forca, unidade: x.unidade }));
const resumoTs = (d: ReturnType<typeof melhorDivisao>) =>
  d && { mascara: d.mascara, diferenca: d.diferenca, separados: d.maisFortesSeparados, radiant: d.radiant.map((a) => `${a.userId}:${a.role}`), dire: d.dire.map((a) => `${a.userId}:${a.role}`) };
type Atrib = { user_id: string; role: string };
const resumoSql = (d: { mascara: number; diferenca: number; mais_fortes_separados: boolean; radiant: Atrib[]; dire: Atrib[] } | null) =>
  d && { mascara: d.mascara, diferenca: d.diferenca, separados: d.mais_fortes_separados, radiant: d.radiant.map((a) => `${a.user_id}:${a.role}`), dire: d.dire.map((a) => `${a.user_id}:${a.role}`) };

describe("a divisão do banco é a do TypeScript", () => {
  it("200 cenários sorteados escolhem a mesma divisão, com as mesmas funções", async () => {
    if (!url || !chave) throw new Error("faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente");
    const db = createClient(url, chave, { auth: { persistSession: false } });
    const r = sorteio(20261202);
    const diferentes: { cenario: number; ts: string; banco: string }[] = [];
    let semDivisao = 0;
    for (let i = 0; i < 200; i++) {
      const jogadores = cenario(r, i);
      const ts = resumoTs(melhorDivisao(jogadores));
      const { data, error } = await db.rpc("liga_melhor_divisao", { p_jogadores: paraBanco(jogadores) });
      if (error) throw new Error(`cenário ${i}: ${error.message}`);
      const banco = resumoSql(data);
      if (ts === null) semDivisao += 1;
      if (JSON.stringify(ts) !== JSON.stringify(banco)) diferentes.push({ cenario: i, ts: JSON.stringify(ts), banco: JSON.stringify(banco) });
    }
    console.log(`200 cenários; ${200 - semDivisao} com divisão, ${semDivisao} sem divisão possível pelas funções; ${diferentes.length} diferentes`);
    if (diferentes.length) console.table(diferentes.slice(0, 10));
    expect(diferentes).toEqual([]);
  });

  it("a força de cada medalha (11 a 85) é a mesma nos dois", async () => {
    if (!url || !chave) throw new Error("faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente");
    const db = createClient(url, chave, { auth: { persistSession: false } });
    const diferentes: string[] = [];
    for (let rt = 0; rt <= 85; rt++) {
      const { data, error } = await db.rpc("liga_forca_medalha", { p_rank_tier: rt });
      if (error) throw new Error(error.message);
      if ((seedMmrFromRankTier(rt) ?? null) !== (data ?? null)) diferentes.push(`${rt}: ts ${seedMmrFromRankTier(rt)} banco ${data}`);
    }
    expect(diferentes).toEqual([]);
  });
});
