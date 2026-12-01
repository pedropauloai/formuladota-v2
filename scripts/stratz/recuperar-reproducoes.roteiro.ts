// Recupera de uma vez a reprodução das partidas com a galera que o STRATZ ainda tem, pela mesma tarefa do
// cron: uma partida por rodada e uma chamada por vez (bem abaixo de 8 por segundo e 150 por minuto), até
// nenhuma partida estar na vez. Depois baixa cada arquivo guardado, descomprime e confere a partida e as
// posições contra a linha de party_match_stratz. Grava no banco e no bucket do .env.local (a produção):
// rodar só de propósito, com pnpm stratz:recuperar.

import { describe, expect, it, vi } from "vitest";
import { coverageByPlayer } from "@/lib/dota/stratz-replay";
import { REPLAY_BUCKET, readReplayFile } from "@/lib/dota/stratz-replay-file";
import { refreshStratzReplays } from "@/lib/dota/stratz-replay-server";
import { createServiceClient } from "@/lib/supabase/service";

vi.mock("server-only", () => ({}));

const MAX_RODADAS = 80;
const PAUSA_MS = 2_000;
// Partida antiga o STRATZ reconstrói do replay e pode passar dos 20 s do cron; aqui não há esse teto.
const LIMITE_DA_CHAMADA_MS = 90_000;

async function recuperar(): Promise<void> {
  for (let rodada = 1; rodada <= MAX_RODADAS; rodada++) {
    const r = await refreshStratzReplays(new Date(), LIMITE_DA_CHAMADA_MS);
    console.log(`rodada ${rodada}: ${JSON.stringify(r)}`);
    if (r.semChave) throw new Error("falta a STRATZ_API_KEY no .env.local");
    if (r.idas === 0 && r.desistencias === 0) return;
    await new Promise((resolve) => setTimeout(resolve, PAUSA_MS));
  }
}

/** Baixa o arquivo guardado e conta de novo: a partida e o total de posições têm de bater com a linha. */
async function conferir(matchId: number, path: string): Promise<{ partida: unknown; posicoes: number; gzipBytes: number }> {
  const { data, error } = await createServiceClient().storage.from(REPLAY_BUCKET).download(path);
  if (error || !data) throw new Error(`baixar ${path} falhou: ${error?.message ?? "sem conteúdo"}`);
  const bytes = new Uint8Array(await data.arrayBuffer());
  const file = await readReplayFile(bytes);
  if (!file) throw new Error(`${path} não tem a forma de uma reprodução`);
  const cobertura = coverageByPlayer(file.match);
  const posicoes = cobertura.reduce((total, c) => total + c.positions, 0);
  const semPosicao = Math.max(...cobertura.map((c) => (c.seconds > 0 ? c.missing / c.seconds : 1)));
  console.log(
    `${matchId}: arquivo de ${Math.round(bytes.byteLength / 1024)} KB com ${posicoes} posições; ` +
      `jogador com menos: ${Math.min(...cobertura.map((c) => c.positions))}; pior jogador sem posição: ${(semPosicao * 100).toFixed(1)}% dos segundos`
  );
  return { partida: file.match.id, posicoes, gzipBytes: bytes.byteLength };
}

describe("recuperação da reprodução das partidas com a galera", () => {
  it("guarda o que o STRATZ ainda tem, e cada arquivo bate com a tabela", async () => {
    await recuperar();
    const { data, error } = await createServiceClient()
      .from("party_match_stratz")
      .select("dota_match_id, storage_path, positions_total, gzip_bytes")
      .not("storage_path", "is", null)
      .order("dota_match_id");
    if (error) throw new Error(`ler as partidas guardadas falhou: ${error.message}`);
    expect((data ?? []).length).toBeGreaterThan(0);
    for (const row of data ?? []) {
      if (!row.storage_path) continue;
      const arquivo = await conferir(Number(row.dota_match_id), row.storage_path);
      expect(arquivo).toEqual({ partida: Number(row.dota_match_id), posicoes: row.positions_total, gzipBytes: row.gzip_bytes });
    }
  });
});
