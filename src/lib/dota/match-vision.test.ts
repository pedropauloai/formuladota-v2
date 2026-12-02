import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gameCoordToPct, minimapFor, minimapSrc, patchOf } from "./match-vision";

const PUBLIC = new URL("../../../public", import.meta.url);
const NEW = minimapFor(61);
const OLD = minimapFor(60);
const px = (x: number, y: number, frame = NEW): [number, number] => {
  const { leftPct, topPct } = gameCoordToPct(x, y, frame);
  return [(leftPct / 100) * 900, (topPct / 100) * 900];
};

describe("minimapa por patch, cada imagem com o seu enquadramento", () => {
  it("o 7.42 (patch 61) e os seguintes usam o mapa inteiro, das células 56 a 200; os anteriores, o do OpenDota, de 64 a 191", () => {
    expect(NEW).toMatchObject({ src: "/dota/minimap/minimap-742-inteiro.jpg", min: 56, span: 144 });
    expect(minimapFor(62).src).toBe(NEW.src);
    expect(OLD).toMatchObject({ src: "/dota/minimap/minimap-740.jpg", min: 64, span: 127, portals: [] });
    expect(minimapFor(null).src).toBe(NEW.src);
    expect(minimapSrc(60)).toBe(OLD.src);
    expect(patchOf({ patch: 61 })).toBe(61);
    expect(patchOf({})).toBeNull();
  });

  it("a mesma célula cai em lugares diferentes em cada imagem (a conta é por imagem)", () => {
    expect(gameCoordToPct(64, 191, OLD)).toEqual({ leftPct: 0, topPct: 0 });
    expect(gameCoordToPct(128, 128, NEW)).toEqual({ leftPct: 50, topPct: 50 });
    expect(gameCoordToPct(56, 56, NEW)).toEqual({ leftPct: 0, topPct: 100 });
  });

  // Pedir ao OpenDota um arquivo que não existe devolve a página do site com 200: o teste lê os bytes.
  it.each(["/dota/minimap/minimap-742-inteiro.jpg", "/dota/minimap/minimap-740.jpg"])("%s é um JPEG de 900x900 de verdade", (src) => {
    const bytes = readFileSync(new URL(`.${src}`, `${PUBLIC.href}/`));
    expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    // A largura e a altura ficam no primeiro marcador SOF (C0 ou C2) do arquivo.
    const sof = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2));
    expect([bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]).toEqual([900, 900]);
  });

  it("no 7.42, as tocas do Roshan medidas no STRATZ caem nas crateras medidas na imagem", () => {
    // Crateras medidas na minimap-742-inteiro.jpg (900x900): a de cima em (298, 331), a de baixo em (592, 583).
    const [tx, ty] = px(102, 146);
    const [bx, by] = px(150, 106);
    expect([Math.abs(tx - 298), Math.abs(ty - 331)].every((d) => d < 12)).toBe(true);
    expect([Math.abs(bx - 592), Math.abs(by - 583)].every((d) => d < 12)).toBe(true);
  });

  it("os 2 portais do 7.42 ficam onde os heróis saltam nas partidas, não nas espirais (a toca da Tormenta)", () => {
    // Os pontos fixos de ida e volta dos saltos com uns 4 s de canalização, nas partidas do 7.42 (patch 61): no alto e
    // embaixo, 75 saltos em 13 partidas, em cima das escadas da arte. O par perto dos cantos só aparece nas partidas do
    // 7.41 (patch 60): era o portal de antes e não entra.
    const medidos: [number, number][] = [[104.6, 192.0], [148.8, 61.2]];
    expect(NEW.portals).toHaveLength(2);
    for (const [x, y] of medidos) expect(NEW.portals.some((p) => Math.hypot(p.x - x, p.y - y) < 1.5)).toBe(true);
    for (const [x, y] of [[77.3, 184.6], [176.7, 69.5]] as [number, number][]) {
      expect(NEW.portals.some((p) => Math.hypot(p.x - x, p.y - y) < 10)).toBe(false);
    }
    // As espirais da arte, (67, 126) e (833, 748), são a toca da Tormenta: nenhum portal fica em cima delas.
    const spots = NEW.portals.map((p) => px(p.x, p.y));
    for (const [x, y] of spots) {
      expect(Math.hypot(x - 67, y - 126)).toBeGreaterThan(40);
      expect(Math.hypot(x - 833, y - 748)).toBeGreaterThan(40);
      // O ícone (uns 21 px de raio na imagem) cabe inteiro dentro dela.
      expect(Math.min(x, y, 900 - x, 900 - y)).toBeGreaterThan(24);
    }
  });
});
