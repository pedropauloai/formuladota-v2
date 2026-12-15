import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { upsert, settings } = vi.hoisted(() => ({
  upsert: vi.fn(),
  settings: { NEXT_PUBLIC_SITE_URL: "https://www.formuladota.com.br" },
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: (table: string) => ({ upsert: (row: unknown) => upsert(table, row) }) }) }));
vi.mock("@/lib/env", () => ({ publicEnv: settings }));
vi.mock("@/lib/loja/rate-limit", () => ({ allowRequest: () => true, clientIp: () => "" }));

const prod = "https://www.formuladota.com.br";
const preview = "https://preview.example";
const post = (path: string, host = prod, site = host) => POST(new Request(host + "/api/visita", {
  method: "POST",
  body: JSON.stringify({ sessionId: "sessiontest123456", url: site + path }),
}));

beforeEach(() => {
  settings.NEXT_PUBLIC_SITE_URL = prod;
  upsert.mockReset().mockResolvedValue({ error: null });
});

describe("confirmação de gravação do funil", () => {
  it("não confirma quando só a primeira tabela foi gravada", async () => {
    upsert.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: "erro simulado" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect((await post("/meta")).headers.get("x-visita")).toBe("falhou");
      expect(upsert).toHaveBeenCalledTimes(2);
    } finally {
      log.mockRestore();
    }
  });

  it("classifica produção e não trata a prévia HTTPS como produção", async () => {
    expect((await post("/meta")).headers.get("x-visita")).toBe("gravada");
    expect(upsert).toHaveBeenCalledWith("site_pageviews", expect.objectContaining({ is_test: false }));
    upsert.mockClear();
    expect((await post("/meta", preview)).headers.get("x-visita")).toBe("gravada");
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls.every(([, row]) => row.is_test === true)).toBe(true);
  });

  it("não altera o funil nem a origem nas prévias cosméticas; preserva Planos", async () => {
    for (const path of [
      "/planos/moldura-previa?utm_source=ig",
      "/plans/previa-identidade",
      "/planes/previa-fundos.html",
      "/planos/previa-cosmeticos",
    ]) {
      const response = await post(path);
      expect(response.status).toBe(204);
      expect(response.headers.get("x-visita")).toBe("ignorada");
      expect(response.headers.get("set-cookie")).toBeNull();
    }
    expect(upsert).not.toHaveBeenCalled();
    expect((await post("/planos")).headers.get("x-visita")).toBe("gravada");
    expect(upsert).toHaveBeenCalledWith("site_pageviews", expect.objectContaining({ path: "/planos", is_test: false }));
  });

  it("registra abertura como categoria única, sem cookie; ignora detalhe antigo", async () => {
    const response = await post("/minhas-partidas/relatorio-aberto");
    expect(response.headers.get("x-visita")).toBe("gravada");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(upsert).toHaveBeenCalledExactlyOnceWith("site_pageviews", {
      session_id: "sessiontest123456", is_test: false, path: "/minhas-partidas/relatorio-aberto",
    });
    upsert.mockClear();
    expect((await post("/minhas-partidas/9112676726")).headers.get("x-visita")).toBe("ignorada");
    expect(upsert).not.toHaveBeenCalled();
  });
});
