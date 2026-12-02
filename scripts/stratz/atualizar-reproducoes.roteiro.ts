// Busca de novo, com a consulta atual, as reproduções guardadas com uma consulta mais velha (a 2 trouxe o segundo
// de cada nível), enquanto o STRATZ ainda tem a partida: uma chamada por vez, com pausa. A partida que o STRATZ já
// apagou fica com o arquivo antigo. Grava no banco e no bucket do ambiente (a produção): rodar só de propósito,
// com pnpm stratz:atualizar. Com BACKUP_DIR, guarda antes uma cópia de cada arquivo que vai ser trocado.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REPLAY_QUERY_VERSION } from "@/lib/dota/stratz-replay";
import { REPLAY_BUCKET, readReplayFile, type ReplayFile } from "@/lib/dota/stratz-replay-file";
import { refetchStoredReplay } from "@/lib/dota/stratz-replay-server";
import { createServiceClient } from "@/lib/supabase/service";

vi.mock("server-only", () => ({}));

const PAUSA_MS = 2_000;
// Partida antiga o STRATZ reconstrói do replay e pode passar dos 20 s do cron; aqui não há esse teto.
const LIMITE_DA_CHAMADA_MS = 90_000;

// O download comum do Storage passa por um cache de até 1 hora e devolveria o arquivo de antes da troca: o link
// assinado com um parâmetro novo a cada leitura vem sempre do bucket.
async function baixar(path: string): Promise<Uint8Array<ArrayBuffer>> {
  const { data, error } = await createServiceClient().storage.from(REPLAY_BUCKET).createSignedUrl(path, 60);
  if (error || !data) throw new Error(`assinar ${path} falhou: ${error?.message ?? "sem link"}`);
  const res = await fetch(`${data.signedUrl}&leitura=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`baixar ${path} falhou: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Quantos dos 10 jogadores vieram com o segundo de cada nível. */
function comNivel(file: ReplayFile | null): number {
  const players = Array.isArray(file?.match.players) ? file.match.players : [];
  return players.filter((p) => {
    const level = (p as { stats?: { level?: unknown } } | null)?.stats?.level;
    return Array.isArray(level) && level.length > 0;
  }).length;
}

describe("atualização das reproduções guardadas para a consulta atual", () => {
  it("cada arquivo fica na consulta atual, ou com o antigo quando o STRATZ já apagou a partida", async () => {
    const { data, error } = await createServiceClient()
      .from("party_match_stratz")
      .select("dota_match_id, storage_path")
      .not("storage_path", "is", null)
      .order("dota_match_id");
    if (error) throw new Error(`ler as partidas guardadas falhou: ${error.message}`);
    const resumo: { partida: number; antes: number | null; depois: string; niveis: number }[] = [];
    for (const row of data ?? []) {
      if (!row.storage_path) continue;
      const partida = Number(row.dota_match_id);
      const antes = await baixar(row.storage_path);
      const arquivo = await readReplayFile(antes);
      if (arquivo && arquivo.queryVersion >= REPLAY_QUERY_VERSION) {
        resumo.push({ partida, antes: arquivo.queryVersion, depois: "já estava na consulta atual", niveis: comNivel(arquivo) });
        continue;
      }
      if (process.env.BACKUP_DIR) {
        mkdirSync(process.env.BACKUP_DIR, { recursive: true });
        writeFileSync(join(process.env.BACKUP_DIR, row.storage_path), antes);
      }
      const r = await refetchStoredReplay(partida, LIMITE_DA_CHAMADA_MS);
      const depois = r.kind === "guardada" ? await readReplayFile(await baixar(row.storage_path)) : null;
      const situacao = r.kind === "guardada" ? `trocado (${Math.round(r.file.gzipBytes / 1024)} KB)` : `ficou o antigo: ${r.kind === "vazia" ? r.reason : r.error}`;
      resumo.push({ partida, antes: arquivo?.queryVersion ?? null, depois: situacao, niveis: comNivel(depois ?? arquivo) });
      await new Promise((resolve) => setTimeout(resolve, PAUSA_MS));
    }
    console.table(resumo);
    expect(resumo.length).toBeGreaterThan(0);
    // Partida trocada sem o nível dos 10 quer dizer campo que o STRATZ não mandou.
    expect(resumo.filter((r) => r.depois.startsWith("trocado") && r.niveis !== 10)).toEqual([]);
  });
});
