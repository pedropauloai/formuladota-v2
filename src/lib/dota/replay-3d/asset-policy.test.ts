import { describe, expect, it } from "vitest";
import { replay3DAssetsApproved, replayAssetType } from "./asset-policy";

describe("private replay assets", () => {
  it("requires approval and nothing else", () => {
    expect(replay3DAssetsApproved("0")).toBe(false);
    expect(replay3DAssetsApproved("1")).toBe(true);
    expect(replay3DAssetsApproved(undefined)).toBe(false);
  });
  it("does not serve arbitrary storage paths; any valid match id serves its detl", () => {
    expect(replayAssetType(["timelines", "9112676726.core.detl"])).toBe("application/octet-stream");
    expect(replayAssetType(["timelines", "12345.core.detl"])).toBeNull();
    for (const key of [["..","private.json"],["models","v3","../../user.json"],["maps","%2e%2e","image.webp"],["models","v3","script.html"],["other","notes.json"]]) {
      expect(replayAssetType(key)).toBeNull();
    }
  });
  it("permits vetted GPU assets with fixed MIME types", () => {
    expect(replayAssetType(["data","models-v3.json"])).toBe("application/json");
    expect(replayAssetType(["maps","7.42a-v2","r4","3d","tex","tree_01.webp"])).toBe("image/webp");
    expect(replayAssetType(["models","v3","tinker.glbz"])).toBe("application/octet-stream");
  });
});
