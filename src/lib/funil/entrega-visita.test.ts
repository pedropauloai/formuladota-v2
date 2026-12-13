import { describe, expect, it, vi } from "vitest";
import { createVisitDelivery, isNonProductionVisit, visitWriteResult } from "./entrega-visita";

const prod = new URL("https://www.formuladota.com.br");
const header = (value: string) => new Response(null, { status: 204, headers: { "x-visita": value } });

describe("classificação de sessões", () => {
  it("aceita somente os domínios publicados por HTTPS", () => {
    expect(isNonProductionVisit(prod, prod, new URL("https://formuladota.com.br/meta"))).toBe(false);
    for (const value of ["https://preview.example", "https://localhost", "http://www.formuladota.com.br", "https://formuladota.com.br:444"]) {
      const dev = new URL(value);
      expect(isNonProductionVisit(dev, prod, prod)).toBe(true);
      expect(isNonProductionVisit(prod, dev, prod)).toBe(true);
      expect(isNonProductionVisit(prod, prod, dev)).toBe(true);
    }
  });

  it("confirma apenas quando todas as gravações previstas passam", () => {
    expect(visitWriteResult(undefined, null)).toBe("gravada");
    expect(visitWriteResult(new Error("visita"), null)).toBe("falhou");
    expect(visitWriteResult(null, new Error("página"))).toBe("falhou");
  });
});

describe("entrega das métricas", () => {
  it("não marca falha de rede, 429, resposta sem confirmação ou gravação recusada", async () => {
    const rememberPath = vi.fn();
    const deliver = createVisitDelivery({ rememberPath });
    await deliver("/meta", () => Promise.reject(new Error("offline")));
    await deliver("/meta", async () => new Response(null, { status: 429 }));
    await deliver("/meta", async () => new Response(null, { status: 204 }));
    await deliver("/meta", async () => header("falhou"));
    await deliver("/meta", async () => header("ignorada"));
    expect(rememberPath).not.toHaveBeenCalled();
    await deliver("/meta", async () => header("gravada"));
    expect(rememberPath).toHaveBeenCalledExactlyOnceWith("/meta");
  });

  it("coalesce o mesmo caminho em voo sem bloquear outro", async () => {
    const rememberPath = vi.fn();
    const duplicate = vi.fn(async () => header("gravada"));
    const deliver = createVisitDelivery({ rememberPath });
    let complete!: (value: Response) => void;
    const current = deliver("/meta", () => new Promise((resolve) => { complete = resolve; }));
    await deliver("/meta", duplicate);
    await deliver("/planos", async () => header("gravada"));
    expect(duplicate).not.toHaveBeenCalled();
    expect(rememberPath).toHaveBeenCalledExactlyOnceWith("/planos");
    complete(header("gravada"));
    await current;
    expect(rememberPath).toHaveBeenLastCalledWith("/meta");
  });
});

