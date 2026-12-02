import { describe, expect, it } from "vitest";
import { faixaDaysQuery } from "./stratz-days";

describe("dia a dia da lista por faixa", () => {
  it("o Imortal continua pedindo só a medalha Imortal, um apelido por função", () => {
    const q = faixaDaysQuery("imm", 30);
    expect(q).toContain("p1: winDay(take: 30, bracketIds: [IMMORTAL], positionIds: [POSITION_1])");
    expect(q).toContain("p5: winDay(take: 30, bracketIds: [IMMORTAL], positionIds: [POSITION_5])");
  });

  it("as outras faixas pedem as duas medalhas juntas (a STRATZ soma numa linha só)", () => {
    expect(faixaDaysQuery("di", 3)).toContain("p2: winDay(take: 3, bracketIds: [DIVINE, IMMORTAL], positionIds: [POSITION_2])");
    expect(faixaDaysQuery("hg", 30)).toContain("bracketIds: [HERALD, GUARDIAN]");
  });
});
