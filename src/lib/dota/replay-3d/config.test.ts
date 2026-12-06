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
    // Toda a linha 7.42 (base + letras) usa o mapa 7.42 medido e o HD 7.42a-v2.
    expect(backdrop3D("7.42")?.src).toBe("/replay-3d-assets/maps/7.42/map.webp");
    expect(backdrop3D("7.42")?.hd.relief).toBe("/replay-3d-assets/maps/7.42a-v2/r4/3d/");
    expect(backdrop3D("7.42a")?.src).toBe("/replay-3d-assets/maps/7.42/map.webp");
    expect(backdrop3D("7.42a")?.hd.relief).toMatch(/^\/replay-3d-assets\//);
    expect(backdrop3D("7.42b")?.src).toBe("/replay-3d-assets/maps/7.42/map.webp");
    expect(backdrop3D("7.42c")?.src).toBe("/replay-3d-assets/maps/7.42/map.webp");
    // Toda a linha 7.41 (base + letras) usa o mapa 7.41 medido e o HD 7.41f-v2.
    expect(backdrop3D("7.41")?.src).toBe("/replay-3d-assets/maps/7.41/map.webp");
    expect(backdrop3D("7.41")?.hd.relief).toBe("/replay-3d-assets/maps/7.41f-v2/r4/3d/");
    expect(backdrop3D("7.41a")?.src).toBe("/replay-3d-assets/maps/7.41/map.webp");
    // Patch base novo (7.43) pode mudar a geometria: sem mapa, cai para o 2D.
    expect(backdrop3D("7.43")).toBeNull();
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
