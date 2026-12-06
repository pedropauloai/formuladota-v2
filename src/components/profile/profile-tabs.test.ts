// O resolvedor de abas do perfil: o apelido antigo "historico" vira "formuladota", aba inválida cai em
// "perfil" e aba self-only (Histórico da conta) no perfil público também cai em "perfil".

import { describe, expect, it } from "vitest";
import { PUBLIC_TABS, resolveProfileTab, VALID_TABS } from "./profile-tabs";

describe("resolveProfileTab", () => {
  it("aceita cada aba válida", () => {
    for (const tab of VALID_TABS) expect(resolveProfileTab(tab)).toBe(tab);
  });

  it("o apelido antigo historico vira formuladota", () => {
    expect(resolveProfileTab("historico")).toBe("formuladota");
  });

  it("sem tab ou com tab inválida cai em perfil", () => {
    expect(resolveProfileTab(undefined)).toBe("perfil");
    expect(resolveProfileTab(null)).toBe("perfil");
    expect(resolveProfileTab("")).toBe("perfil");
    expect(resolveProfileTab("conquistas")).toBe("perfil");
  });

  it("a ordem das abas é perfil, os dois históricos, conduta e progresso", () => {
    expect(VALID_TABS).toEqual(["perfil", "formuladota", "conta", "conduta", "progresso"]);
  });

  it("o perfil público mostra tudo menos o Histórico da conta, que é só do dono", () => {
    expect(PUBLIC_TABS).toEqual(["perfil", "formuladota", "conduta", "progresso"]);
    expect(resolveProfileTab("conta", PUBLIC_TABS)).toBe("perfil");
    expect(resolveProfileTab("historico", PUBLIC_TABS)).toBe("formuladota");
    expect(resolveProfileTab("formuladota", PUBLIC_TABS)).toBe("formuladota");
  });
});
