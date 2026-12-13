import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heroTextFromValve } from "./valve-hero-text";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));

describe("nomes oficiais em português do datafeed da Valve", () => {
  const texto = heroTextFromValve(fixture("valve-herodata-tinker-pt.json"));

  it("habilidades pelo nome do cliente em português", () => {
    expect(texto?.abilities["5152"]).toBe("Marcha das Máquinas");
    expect(texto?.abilities["5153"]).toBe("Rearmar");
  });

  it("o número do talento vem do valor que ele soma na habilidade", () => {
    expect(texto?.talents["6152"]).toBe("+50 de dano para Laser");
    expect(texto?.talents["1266"]).toBe("+1s de duração para Marcha das Máquinas");
    expect(texto?.talents["1797"]).toBe("-0,25 s de tempo de canalização do Rearm");
  });

  it("o número que está no próprio talento", () => {
    expect(texto?.talents["1675"]).toBe("+10% de redução de custo/perda de mana");
  });

  it("número que o datafeed não traz sai do nome já resolvido da OpenDota", () => {
    const comReserva = heroTextFromValve(fixture("valve-herodata-tinker-pt.json"), (id) => (id === 413 ? "-0.5s Keen Conveyance Channel Time" : null));
    expect(comReserva?.talents["413"]).toBe("-0,5s de canalização para Transporte Keen");
  });

  it("sem a reserva, o número que falta fica como um traço curto, sem marcador cru na tela", () => {
    expect(texto?.talents["413"]).toBe("-–s de canalização para Transporte Keen");
    expect(Object.values(texto?.talents ?? {}).some((t) => t.includes("{"))).toBe(false);
  });

  it("resposta fora do formato não vira texto", () => {
    expect(heroTextFromValve({ result: {} })).toBeNull();
  });
});
