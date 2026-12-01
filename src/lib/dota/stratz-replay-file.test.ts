import { describe, expect, it } from "vitest";
import { REPLAY_QUERY_VERSION } from "./stratz-replay";
import { gunzip, gzip, readReplayFile, replayFileBytes, replayPath } from "./stratz-replay-file";

const PARTIDA = {
  id: 9112676726,
  durationSeconds: 3239,
  players: Array.from({ length: 10 }, (_, i) => ({
    playerSlot: i < 5 ? i : 123 + i,
    playbackData: { playerUpdatePositionEvents: Array.from({ length: 200 }, (_, t) => ({ time: t, x: 74 + (t % 3) * 2, y: 110 })) },
  })),
};

describe("arquivo da reprodução no bucket", () => {
  it("o caminho é o que a migration 217 aceita", () => {
    expect(replayPath(9112676726)).toBe("9112676726.json.gz");
  });

  it("gzip e volta: o arquivo lido é a partida guardada, com a versão da consulta e a hora", async () => {
    const json = replayFileBytes(PARTIDA, "2026-12-01T22:00:00.000Z");
    const gz = await gzip(json);
    expect(gz[0]).toBe(0x1f);
    expect(gz[1]).toBe(0x8b);
    expect(gz.byteLength).toBeLessThan(json.byteLength / 5);
    expect(await gunzip(gz)).toEqual(json);
    expect(await readReplayFile(gz)).toEqual({ queryVersion: REPLAY_QUERY_VERSION, fetchedAt: "2026-12-01T22:00:00.000Z", match: PARTIDA });
  });

  it("arquivo sem a forma de uma reprodução: null", async () => {
    const torto = await gzip(new TextEncoder().encode(JSON.stringify({ match: [] })));
    expect(await readReplayFile(torto)).toBeNull();
  });
});
