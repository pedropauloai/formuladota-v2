import { describe, expect, it } from "vitest";
import { partyPlayerIds } from "./party-players";

describe("partyPlayerIds", () => {
  it("o PPA vem primeiro, depois quem ele registrou e quem o site reconheceu na party, sem repetir", () => {
    expect(partyPlayerIds("ppa", ["ana", "beto"], ["beto", "caio", "ppa"])).toEqual(["ppa", "ana", "beto", "caio"]);
  });

  it("sem a conta do PPA achada, a lista segue só com a galera", () => {
    expect(partyPlayerIds(null, ["ana"], ["caio"])).toEqual(["ana", "caio"]);
  });
});
