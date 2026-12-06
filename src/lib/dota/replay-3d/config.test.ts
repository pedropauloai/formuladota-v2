import { describe, expect, it } from "vitest";
import { backdrop3D, replay3DEnabled } from "./config";
import { parseModelStore } from "./model-store";

describe("Replay 3D opt-in", () => {
  it("accepts any valid match id and rejects malformed ones", () => {
    expect(replay3DEnabled("9112676726")).toBe(true);
    expect(replay3DEnabled("911267672")).toBe(true);
    expect(replay3DEnabled("12345")).toBe(false);
    expect(replay3DEnabled("../model")).toBe(false);
    expect(replay3DEnabled("")).toBe(false);
  });
  it("requires a calibrated patch instead of guessing", () => {
    expect(backdrop3D("7.42b")).toBeNull();
    expect(backdrop3D("7.42a")?.hd.relief).toMatch(/^\/replay-3d-assets\//);
    // 7.41 has its own measured map (own art, own world.json); letter patches are not guessed.
    expect(backdrop3D("7.41")?.src).toBe("/replay-3d-assets/maps/7.41/map.webp");
    expect(backdrop3D("7.41")?.hd.relief).toBe("/replay-3d-assets/maps/7.41f-v2/r4/3d/");
    expect(backdrop3D("7.41a")).toBeNull();
    expect(backdrop3D("7.40")).toBeNull();
  });
  it("does not accept external or unvalidated model paths", () => {
    const good = { base: "/replay-3d-assets/models/v3/", heroes: ["tinker"], units: ["npc_dota_roshan"] };
    expect(parseModelStore(good)).toEqual(good);
    for (const base of ["https://example.com/", "//example.com/", "/replay-3d-assets/models/v3/../"]) {
      expect(parseModelStore({ ...good, base })).toBeNull();
    }
    expect(parseModelStore({ ...good, units: ["../anything"] })).toBeNull();
  });
});
