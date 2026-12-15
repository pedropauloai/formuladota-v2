import { describe, expect, it } from "vitest";
import { findDemoCount, proximoFindDemo, type FindDemoRole } from "./find-demo-state";

const inicial = { role: "safelane" as FindDemoRole, ativo: false };

describe("vitrine do find por função", () => {
  it("mostra ocupação de exemplo antes de iniciar", () => {
    expect(findDemoCount("safelane", inicial)).toBe(2);
    expect(findDemoCount("midlane", inicial)).toBe(1);
  });
  it("troca de função mantendo a busca simulada e contando a pessoa uma vez", () => {
    const buscando = proximoFindDemo(inicial, { tipo: "iniciar" });
    expect(findDemoCount("safelane", buscando)).toBe(3);
    const mudou = proximoFindDemo(buscando, { tipo: "funcao", role: "midlane" });
    expect(mudou).toEqual({ role: "midlane", ativo: true });
    expect(findDemoCount("safelane", mudou)).toBe(2);
    expect(findDemoCount("midlane", mudou)).toBe(2);
  });
  it("encerra só a simulação e preserva a preferência", () => {
    const saiu = proximoFindDemo({ role: "offlane", ativo: true }, { tipo: "sair" });
    expect(saiu).toEqual({ role: "offlane", ativo: false });
    expect(findDemoCount("offlane", saiu)).toBe(2);
  });
});
