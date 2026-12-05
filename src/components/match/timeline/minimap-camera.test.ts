import { describe, expect, it } from "vitest";
import type { ReplayPlayer } from "@/lib/dota/timeline/replay";
import { cameraTransform, constrainCamera, DEFAULT_MINIMAP_CAMERA, heroCameraPosition, panCamera, zoomCamera } from "./minimap-camera";

describe("2D minimap camera", () => {
  it("anchors zoom to the pointer and supports translating the center of a pinch", () => {
    expect(zoomCamera(DEFAULT_MINIMAP_CAMERA, 2, { x: 70, y: 30 })).toEqual({ x: 60, y: 40, zoom: 2 });
    expect(zoomCamera(DEFAULT_MINIMAP_CAMERA, 2, { x: 70, y: 30 }, { x: 50, y: 50 })).toEqual({ x: 70, y: 30, zoom: 2 });
  });
  it("pans by the zoom-adjusted screen delta without exposing the area outside the map", () => {
    expect(panCamera({ x: 50, y: 50, zoom: 2 }, { x: 14, y: -20 })).toEqual({ x: 43, y: 60, zoom: 2 });
    expect(panCamera({ x: 50, y: 50, zoom: 2 }, { x: 120, y: -400 })).toEqual({ x: 25, y: 75, zoom: 2 });
    expect(constrainCamera({ x: 5, y: 95, zoom: 10 })).toEqual({ x: 12.5, y: 87.5, zoom: 4 });
  });
  it("recenters on returning to 100% and produces a single transform for image and marks", () => {
    expect(zoomCamera({ x: 30, y: 70, zoom: 2 }, 0.5)).toEqual(DEFAULT_MINIMAP_CAMERA);
    expect(cameraTransform(DEFAULT_MINIMAP_CAMERA)).toBeUndefined();
    expect(cameraTransform({ x: 45, y: 75, zoom: 2 })).toBe("translate(10%, -50%) scale(2)");
  });
  it("holds the last known position during death, then picks up the next point", () => {
    const track: ReplayPlayer = { slot: 2, heroId: 31, t: [0, 4, 12], x: [20, 24, 80], y: [10, 14, 80], dead: [5, 11], levels: null };
    expect(heroCameraPosition(track, 8)).toEqual({ x: 24, y: 14 });
    expect(heroCameraPosition(track, 11)).toEqual({ x: 80, y: 80 });
    expect(heroCameraPosition({ ...track, t: [], x: [], y: [] }, 8)).toBeNull();
  });
});
