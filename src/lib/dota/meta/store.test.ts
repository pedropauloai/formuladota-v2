import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn(), openDota: vi.fn(), stratz: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: () => ({
      select: () => ({ in: db.read }),
      upsert: db.upsert,
    }),
  }),
}));
vi.mock("../opendota-fetch", () => ({ openDotaJson: db.openDota }));
vi.mock("./stratz-days", () => ({ queryFaixaDays: db.stratz }));

import { FAIXAS } from "../hero-meta/faixas";
import { getMetaData, PRO_KEY, refreshMeta, summaryKey } from "./store";

const at = "2026-12-14T20:00:00Z";
const patch = { name: "7.42a", startedAt: "2026-11-30T00:00:00Z" };
const summary = {
  version: 3, lastDay: "2026-12-13",
  patches: [patch],
  periods: [], series: { days: [], rows: [] },
};
const pro = { patch: patch.name, startedAt: patch.startedAt, matches: 1, leagues: 1, heroes: [] };
const row = (key: string, data: unknown) => ({ key, data, refreshed_at: at });

beforeEach(() => { vi.resetAllMocks(); });

describe("separação entre leitura pública do meta e atualização", () => {
  it.each([{ extra: [] }, { extra: [row(PRO_KEY, { invalid: true })] }])("mantém o ranking mesmo sem bloco profissional válido (%j)", async ({ extra }) => {
    db.read.mockResolvedValue({ data: [row(summaryKey("imm"), summary), ...extra], error: null });
    await expect(getMetaData("imm")).resolves.toEqual({ summary, summaryAt: at, pro: null, proAt: null });
    expect(db.read).toHaveBeenCalledExactlyOnceWith("key", [summaryKey("imm"), PRO_KEY]);
    expect(db.openDota).not.toHaveBeenCalled();
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("preserva o bloco profissional quando ele já está no cache", async () => {
    db.read.mockResolvedValue({ data: [row(summaryKey("imm"), summary), row(PRO_KEY, pro)], error: null });
    await expect(getMetaData("imm")).resolves.toMatchObject({ summary, pro, proAt: at });
    expect(db.openDota).not.toHaveBeenCalled();
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("deixa o cron voltar a preencher o bloco profissional", async () => {
    db.read.mockResolvedValue({ data: FAIXAS.map(f => row(summaryKey(f), summary)), error: null });
    db.openDota.mockResolvedValue({ rows: [] });
    db.upsert.mockResolvedValue({ error: null });
    await expect(refreshMeta(new Date(at))).resolves.toMatchObject({ pro: "renovado" });
    expect(db.openDota).toHaveBeenCalledOnce();
    expect(db.stratz).not.toHaveBeenCalled();
    expect(db.upsert).toHaveBeenCalledExactlyOnceWith(
      [expect.objectContaining({ key: PRO_KEY, data: expect.objectContaining({ patch: "7.42a" }) })],
      { onConflict: "key" },
    );
  });
});
