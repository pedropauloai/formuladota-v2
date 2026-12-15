import { describe, expect, it } from "vitest";
import { tracadoPreviewEnabled } from "./guard";

describe("prévia local de cosmético", () => {
  it.each(["http://127.0.0.1:18787", "http://localhost:54321", "http://[::1]:18787"])("aceita só backend local: %s", (url) => {
    expect(tracadoPreviewEnabled("development", "1", url)).toBe(true);
  });
  it.each(["https://app.exemplo.com", "http://localhost.exemplo.com:54321", "http://usuario@localhost:54321", "inválida", undefined])("recusa backend fora do teste: %s", (url) => {
    expect(tracadoPreviewEnabled("development", "1", url)).toBe(false);
  });
  it.each(["production", "test", undefined])("não habilita fora do dev: %s", (mode) => {
    expect(tracadoPreviewEnabled(mode, "1", "http://127.0.0.1:18787")).toBe(false);
  });
  it("exige opt-in explícito", () => {
    expect(tracadoPreviewEnabled("development", undefined, "http://127.0.0.1:18787")).toBe(false);
  });
});
