import { describe, expect, it } from "vitest";
import { tenMinuteMarks } from "./chart-math";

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
