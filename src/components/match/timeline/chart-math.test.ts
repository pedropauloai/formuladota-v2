import { describe, expect, it } from "vitest";
import { tenMinuteMarks, timeScale } from "./chart-math";

describe("timeScale: a escala do tempo (segundo → pixel)", () => {
  it("sem pré-jogo começa no 0:00, como antes", () => {
    const s = timeScale(1000, 0, 3240, 48, 10);
    expect(s.start).toBe(0);
    expect(s.xOf(0)).toBe(48);
    expect(s.xOf(3240)).toBe(990);
    expect(s.tOf(48)).toBe(0);
    expect(s.tOf(990)).toBe(3240);
  });

  it("com pré-jogo o domínio começa no negativo e o 0:00 fica dentro", () => {
    const s = timeScale(1000, -90, 3240, 48, 10);
    expect(s.xOf(-90)).toBe(48);
    expect(s.xOf(3240)).toBe(990);
    expect(s.xOf(0)).toBeCloseTo(48 + (90 / 3330) * 942, 6);
    expect(s.tOf(48)).toBe(-90);
    expect(s.tOf(990)).toBe(3240);
    // Fora do domínio, prende nas pontas.
    expect(s.xOf(-200)).toBe(48);
    expect(s.xOf(9999)).toBe(990);
    expect(s.tOf(0)).toBe(-90);
    expect(s.tOf(2000)).toBe(3240);
  });
});

describe("tenMinuteMarks: as marcas de 10 em 10 minutos embaixo do gráfico", () => {
  it("marca 10, 20, 30, 40 e 50 numa partida de 53:59", () => {
    expect(tenMinuteMarks(3239)).toEqual([600, 1200, 1800, 2400, 3000]);
  });

  it("marca o minuto 10 quando a partida termina exatamente nele", () => {
    expect(tenMinuteMarks(600)).toEqual([600]);
  });

  it("partida de menos de 10 minutos não tem marca", () => {
    expect(tenMinuteMarks(599)).toEqual([]);
  });
});
