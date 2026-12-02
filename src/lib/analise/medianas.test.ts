import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lerMedianas } from "./medianas";

// Resposta real de /benchmarks?hero_id=34 (Tinker) da OpenDota, 02/12/2026.
const TINKER: unknown = JSON.parse(readFileSync(new URL("./__fixtures__/opendota-benchmarks-34.json", import.meta.url), "utf8"));

describe("lerMedianas", () => {
  it("lê o percentil 50 de cada número que o relatório usa", () => {
    expect(lerMedianas(TINKER)).toMatchObject({ gold_per_min: 573, xp_per_min: 937, tower_damage: 66 });
    expect(lerMedianas(TINKER)?.hero_damage_per_min).toBeCloseTo(775.245, 2);
  });

  it("resposta sem resultado ou sem a mediana vira null", () => {
    expect(lerMedianas({})).toBeNull();
    expect(lerMedianas({ result: { gold_per_min: [{ percentile: 0.4, value: 1 }] } })).toBeNull();
    expect(lerMedianas(null)).toBeNull();
  });
});
