import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gameCoordToPct, minimapSrc } from "./match-vision";

const PUBLIC = new URL("../../../public", import.meta.url);

describe("minimapa por patch", () => {
  it("o 7.42 (patch 61) e os seguintes usam o mapa novo; os anteriores, o do 7.40", () => {
    expect(minimapSrc(61)).toBe("/dota/minimap/minimap-742.jpg");
    expect(minimapSrc(62)).toBe("/dota/minimap/minimap-742.jpg");
    expect(minimapSrc(60)).toBe("/dota/minimap/minimap-740.jpg");
    expect(minimapSrc(null)).toBe("/dota/minimap/minimap-742.jpg");
  });

  // Pedir ao OpenDota um arquivo que não existe devolve a página do site com 200: o teste lê os bytes.
  it.each(["/dota/minimap/minimap-742.jpg", "/dota/minimap/minimap-740.jpg"])("%s é um JPEG de 900x900 de verdade", (src) => {
    const bytes = readFileSync(new URL(`.${src}`, `${PUBLIC.href}/`));
    expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    // A largura e a altura ficam no primeiro marcador SOF (C0 ou C2) do arquivo.
    const sof = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2));
    expect([bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]).toEqual([900, 900]);
  });

  it("as tocas do Roshan do 7.42 (medidas no STRATZ) caem onde o desenho tem as crateras", () => {
    // Crateras medidas na imagem do 7.42 em 900x900: a de cima em (270, 318) e a de baixo em (608, 602).
    const top = gameCoordToPct(102, 146);
    const bottom = gameCoordToPct(150, 106);
    expect(Math.abs((top.leftPct / 100) * 900 - 270)).toBeLessThan(12);
    expect(Math.abs((top.topPct / 100) * 900 - 318)).toBeLessThan(12);
    expect(Math.abs((bottom.leftPct / 100) * 900 - 608)).toBeLessThan(12);
    expect(Math.abs((bottom.topPct / 100) * 900 - 602)).toBeLessThan(12);
  });
});
