import { describe, expect, it } from "vitest";
import { backdrop3D, replay3DEnabled } from "./config";
import { parseModelStore } from "./model-store";

describe("Replay 3D opt-in", () => {
  it("keeps 2D-only by default and accepts only explicitly configured IDs", () => {
    expect(replay3DEnabled("9112676726", "")).toBe(false);
    expect(replay3DEnabled("9112676726", "9112625071, 9112676726")).toBe(true);
    expect(replay3DEnabled("911267672", "9112676726")).toBe(false);
    expect(replay3DEnabled("../model", "../model")).toBe(false);
  });
  it("requires a calibrated patch instead of guessing", () => {
    expect(backdrop3D("7.42b")).toBeNull();
    expect(backdrop3D("7.42a")?.hd.relief).toMatch(/^\/replay-3d-assets\//);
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
