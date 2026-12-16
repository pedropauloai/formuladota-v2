import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { MatchData } from "@/lib/dota/replay-3d/upstream/types";
import Hud3D, { type HudProps } from "./Hud3D";

const d = {
  events: [], heroes: [], frames: { t: [0, 180], heroes: [] },
  meta: { radiant_win: null },
} as unknown as MatchData;
const base: HudProps = {
  d, getT: () => 24, sel: null, onSelect: vi.fn(), playing: false,
  onToggle: vi.fn(), onSeek: vi.fn(), speed: 1, onSpeed: vi.fn(), speeds: [1, 2],
  backdrop: null, getCam: () => ({ x: 0, y: 0 }), onCam: vi.fn(),
  auto: true, onAuto: vi.fn(), lock: false, onLock: vi.fn(),
  sound: false, onSound: vi.fn(), full: false, onFull: vi.fn(),
};
describe("3D incorporado ao relatório", () => {
  it("não cria outro relógio nem comandos concorrentes na versão incorporada", () => {
    const html = renderToStaticMarkup(createElement(Hud3D, { ...base, embedded: true }));
    expect(html).not.toContain('type="range"');
    expect(html).not.toContain('aria-label="Reproduzir replay"');
    expect(html).not.toContain('aria-label="Tela cheia"');
    expect(html).toContain('aria-label="Seguir herói"');
  });
  it("preserva a interface completa na tela dedicada", () => {
    const html = renderToStaticMarkup(createElement(Hud3D, base));
    expect(html).toContain('type="range"');
    expect(html).toContain('aria-label="Reproduzir replay"');
    expect(html).toContain('aria-label="Tela cheia"');
  });
});
