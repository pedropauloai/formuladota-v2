import { describe, expect, it } from "vitest";
import { safeInternalPath } from "./safe-next";

describe("safeInternalPath", () => {
  it.each(["/party", "/party?utm_source=live", "/loja/vaga-na-party", "/"])("aceita %s", (path) => {
    expect(safeInternalPath(path)).toBe(path);
  });

  it.each(["/planos#shards", "/plans#shards", "/planes#shards"])("aceita a âncora fixa %s", (path) => {
    expect(safeInternalPath(path)).toBe(path);
  });

  it.each([
    "/#shards", "/loja#shards", "/planos#outra", "/plans?plano=anual#shards",
    "/planes#shards/", "/planos#shards\n", "https://externo.invalid/planos#shards",
  ])("não amplia a validação para %s", (path) => {
    expect(safeInternalPath(path)).toBeNull();
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "party", "/party\nSet-Cookie:x", "javascript:alert(1)", null, 42, `/${"a".repeat(250)}`])(
    "recusa %s",
    (path) => {
      expect(safeInternalPath(path)).toBeNull();
    },
  );
});
