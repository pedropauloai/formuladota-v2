// Prova de que o STRATZ tem a posição dos 10 heróis no tempo, na partida 9112676726: falha se algum jogador
// vier com menos de 900 posições, ou se faltar mais de 5% dos segundos da partida depois de completar cada
// segundo com a última posição conhecida. Usa a mesma consulta e a mesma checagem do cron.
// Rodar: pnpm stratz:verificar (a STRATZ_API_KEY vem do .env.local, só na memória; nada é gravado).

import { describe, expect, it } from "vitest";
import { fetchStratzReplay } from "@/lib/dota/stratz-fetch";
import { checkReplay, coverageByPlayer, coverageFailures } from "@/lib/dota/stratz-replay";
import { gzip, replayFileBytes } from "@/lib/dota/stratz-replay-file";

const PARTIDA = 9112676726;

const kb = (bytes: Uint8Array) => Math.round(bytes.byteLength / 1024);

describe(`reprodução da partida ${PARTIDA} no STRATZ`, () => {
  it("os 10 jogadores têm a posição da partida inteira", async () => {
    const chave = process.env.STRATZ_API_KEY;
    if (!chave) throw new Error("falta a STRATZ_API_KEY no .env.local");
    const inicio = performance.now();
    const corpo = await fetchStratzReplay(chave, PARTIDA, 60_000);
    const segundos = ((performance.now() - inicio) / 1000).toFixed(1);
    const replay = checkReplay(corpo, PARTIDA);
    if (replay.kind !== "completa") throw new Error(`o STRATZ não mandou a reprodução: ${replay.reason}`);

    const json = replayFileBytes(replay.match, new Date().toISOString());
    const comprimido = await gzip(json);
    const cobertura = coverageByPlayer(replay.match);
    console.table(
      cobertura.map((l) => ({
        slot: l.player_slot,
        heroi: l.hero_id,
        posicoes: l.positions,
        sem_posicao: `${((l.missing / l.seconds) * 100).toFixed(1)}%`,
        maior_intervalo: `${l.largestGap} s`,
      }))
    );
    console.log(
      `partida de ${replay.durationSeconds} s, ${replay.positionsTotal} posições, resposta em ${segundos} s; ` +
        `arquivo de ${kb(json)} KB, ${kb(comprimido)} KB em gzip`
    );

    // Erro do GraphQL junto da resposta quer dizer campo da consulta que o STRATZ não aceitou.
    expect(replay.warning, "erro do GraphQL na consulta").toBeNull();
    expect(coverageFailures(cobertura)).toEqual([]);
  });
});
