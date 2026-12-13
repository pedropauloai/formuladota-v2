import { describe, expect, it, vi } from "vitest";
import { OpenDotaError } from "../opendota-fetch";
import { settleDetails } from "./high-mmr-telemetry";

vi.mock("@/lib/env", () => ({ serverEnv: {} }));

const p = {id:"1", mmr:7500, seen:100};
const q = {...p, id:"2"};
const seconds = 2000;

describe("diagnóstico de detalhes do Meta 7k+", () => {
  it("distingue fila vazia de falha geral mesmo com feed saudável e preserva a retentativa", async () => {
    const lookup = vi.fn(async () => { throw new OpenDotaError("erro", 503); });
    const queue = new Map([[p.id, p], [q.id, q]]);
    expect((await settleDetails(queue, [], seconds, lookup)).diagnostics.falhas).toBe(0);
    expect(lookup).not.toHaveBeenCalled();
    const { complete, diagnostics } = await settleDetails(queue, [p], seconds, lookup);
    expect(complete).toEqual([]);
    expect(diagnostics).toEqual({consultadas:1, confirmadas:0, nao_prontas:0, sem_resultado_valido:0, falhas:1});
    expect([...queue.values()]).toEqual([q, {...p, attempted:seconds}]);
  });

  it("separa indexação pendente, resposta sem dados válidos e partida confirmada", async () => {
    const r = {...p,id:"3"};
    const queue = new Map([[p.id,p],[q.id,q],[r.id,r]]);
    const complete = { id:r.id, mmr:r.mmr, start:150, picks:[] };
    const output = await settleDetails(queue,[p,q,r],seconds,async row => {
      if (row.id===p.id) throw new OpenDotaError("ainda não indexada",404);
      return row.id===q.id ? null : complete;
    });
    expect(output.complete).toEqual([complete]);
    expect(output.diagnostics).toEqual({consultadas:3,confirmadas:1,nao_prontas:1,sem_resultado_valido:1,falhas:0});
    expect([...queue.keys()]).toEqual([p.id,q.id]);
  });
});
