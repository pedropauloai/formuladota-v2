import { expect, it, vi } from "vitest";
import { getSoundManager } from "./manager";

const audio = vi.hoisted(() => ({
  play: vi.fn(() => 77), volume: vi.fn(), state: vi.fn(() => "loaded"),
}));
vi.mock("howler", () => ({
  Howler: {},
  Howl: class {
    play = audio.play;
    volume = audio.volume;
    state = audio.state;
    constructor({ onload }: { onload: () => void }) { queueMicrotask(onload); }
  },
}));

it("só toca o rollover após gesto, sem enfileirar durante a carga; preserva mudo e volume", async () => {
  const manager = getSoundManager();
  const clock = vi.spyOn(performance, "now").mockReturnValue(2000);
  try {
    await manager.loadSprite("fixture.webm", "fixture.mp3");
    manager.play("hover");
    expect(audio.play).not.toHaveBeenCalled();
    manager.init();
    audio.state.mockReturnValueOnce("loading");
    manager.play("hover");
    manager.setMuted(true);
    manager.play("hover");
    manager.setMuted(false);
    manager.setVolume("interaction", 0);
    manager.play("hover");
    manager.setVolume("interaction", 0.6);
    manager.setMasterVolume(0);
    manager.play("hover");
    expect(audio.play).not.toHaveBeenCalled();

    manager.setMasterVolume(0.5);
    manager.play("hover");
    expect(audio.play).toHaveBeenLastCalledWith("hover");
    expect(audio.volume).toHaveBeenLastCalledWith(0.12, 77);
    clock.mockReturnValue(2219);
    manager.play("hover");
    expect(audio.play).toHaveBeenCalledTimes(1);

    manager.play("click");
    expect(audio.volume).toHaveBeenLastCalledWith(0.3, 77);
    manager.play("match_found");
    expect(audio.volume).toHaveBeenLastCalledWith(0.4, 77);
    clock.mockReturnValue(2220);
    manager.play("hover");
    expect(audio.play.mock.calls.map((call: unknown[]) => call[0])).toEqual(["hover", "click", "match_found", "hover"]);
  } finally {
    clock.mockRestore();
  }
});