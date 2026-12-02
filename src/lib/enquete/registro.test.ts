import { describe, expect, it } from "vitest";
import { montarRegistro, type LinhaDoRegistro } from "./registro";

const U1 = "6b0f4e8a-1d2c-4b3a-9e8f-0a1b2c3d4e5f";
const U2 = "7c1f5e9b-2d3c-4b4a-8e9f-1a2b3c4d5e6f";
const D1 = "0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f";

function linha(parcial: Partial<LinhaDoRegistro> & Pick<LinhaDoRegistro, "voter_key" | "answer">): LinhaDoRegistro {
  return { user_id: null, created_at: "2026-12-02T10:00:00Z", updated_at: "2026-12-02T10:00:00Z", lista_publica_em: null, ...parcial };
}

describe("montarRegistro", () => {
  it("separa quem votou pela conta de quem votou sem conta, e soma o total", () => {
    const r = montarRegistro([
      linha({ voter_key: `u:${U1}`, user_id: U1, answer: "sim", updated_at: "2026-12-02T11:00:00Z", lista_publica_em: "2026-12-02T11:00:00Z" }),
      linha({ voter_key: `u:${U2}`, user_id: U2, answer: "talvez" }),
      linha({ voter_key: `d:${D1}`, answer: "sim" }),
      linha({ voter_key: "d:1a0b9c8d-7e6f-4c3d-8e2f-0f9e8d7c6b5a", answer: "nao" }),
    ]);
    expect(r.total).toEqual({ sim: 2, talvez: 1, nao: 1 });
    expect(r.semConta).toEqual({ sim: 1, talvez: 0, nao: 1 });
    expect(r.contas.map((c) => c.userId)).toEqual([U1, U2]);
  });

  it("mostra quem está na lista pública: só Sim com o aceite gravado", () => {
    const r = montarRegistro([
      linha({ voter_key: `u:${U1}`, user_id: U1, answer: "sim", lista_publica_em: "2026-12-02T11:00:00Z" }),
      linha({ voter_key: `u:${U2}`, user_id: U2, answer: "sim" }),
    ]);
    expect(r.contas.find((c) => c.userId === U1)?.naLista).toBe(true);
    expect(r.contas.find((c) => c.userId === U2)?.naLista).toBe(false);
  });

  it("a conta apagada continua no registro, sem o id, e o mais recente vem primeiro", () => {
    const r = montarRegistro([
      linha({ voter_key: `u:${U1}`, user_id: null, answer: "sim", updated_at: "2026-11-20T10:00:00Z" }),
      linha({ voter_key: `u:${U2}`, user_id: U2, answer: "nao", updated_at: "2026-11-25T10:00:00Z" }),
    ]);
    expect(r.contas).toEqual([
      { userId: U2, resposta: "nao", em: "2026-11-25T10:00:00Z", naLista: false },
      { userId: null, resposta: "sim", em: "2026-11-20T10:00:00Z", naLista: false },
    ]);
  });

  it("ignora resposta fora das três", () => {
    expect(montarRegistro([linha({ voter_key: `u:${U1}`, user_id: U1, answer: "talvez sim" })]).contas).toEqual([]);
  });
});
