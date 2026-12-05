import { describe, expect, it } from "vitest";
import { fightReplayStart, nextFightStart } from "./replay-navigation";
describe("seek to fights", () => {
  it("shows the previous five seconds without moving before zero", () => {
    expect(fightReplayStart({ start: 30 })).toBe(25);
    expect(fightReplayStart({ start: 3 })).toBe(0);
  });
  it("advances through fight markers and stops at the last one", () => {
    const fights = [{ start: 50 }, { start: 20 }];
    expect(nextFightStart(fights, 0)).toBe(15);
    expect(nextFightStart(fights, 15)).toBe(45);
    expect(nextFightStart(fights, 45)).toBeNull();
  });
});
