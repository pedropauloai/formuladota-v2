import { describe, expect, it } from "vitest";
import { winProbPeakLabel } from "./win-prob-label";

// O gráfico desenha a chance dos Iluminados menos 50%: positivo é vantagem deles, negativo, dos Temidos.
describe("winProbPeakLabel", () => {
  it("pico dos Iluminados mostra a chance deles", () => {
    expect(winProbPeakLabel(0.24, "Iluminados", "Temidos")).toBe("74% Iluminados");
  });

  it("pico dos Temidos mostra a chance dos Temidos, não 0% dos Iluminados", () => {
    expect(winProbPeakLabel(-0.496, "Iluminados", "Temidos")).toBe("100% Temidos");
    expect(winProbPeakLabel(-0.2, "Iluminados", "Temidos")).toBe("70% Temidos");
  });

  it("empate fica com os Iluminados, em 50%", () => {
    expect(winProbPeakLabel(0, "Iluminados", "Temidos")).toBe("50% Iluminados");
  });
});
