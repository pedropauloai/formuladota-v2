import { describe, expect, it, vi } from "vitest";
import type { Estado } from "../estado";
import { SNAPSHOT_INICIAL, type SessaoSnapshot } from "./retrato";
import { VigiaDoAusente } from "./vigia-ausente";

const TEMPO = { ausenteMs: 30 * 60_000, avisoMs: 60_000 };

function estado(sala: Partial<NonNullable<Estado["sala"]>> = {}): Estado {
  return {
    saida: null,
    eu: { userId: "eu", papel: "falante", podeFalar: true, vozAberta: true, mutadoPeloDono: false, podeLevantarMao: false, maoDesde: null, podeEscrever: true, podeCompartilharTela: true, motivoTela: null, movidoPara: null },
    sala: { titulo: "Party 1", tipo: "palco", modo: "livre", canal: true, ausente: false, fechaEm: "2100-01-01T00:00:00Z", chatAberto: true, lugares: 5, videoMaxKbps: 6000, ...sala },
  };
}

function montar(sala: Partial<NonNullable<Estado["sala"]>> = {}, ir = vi.fn(async () => true)) {
  let snap: SessaoSnapshot = { ...SNAPSHOT_INICIAL, fase: "na_sala", papel: "falante", estado: estado(sala) };
  const consultar = vi.fn();
  const vigia = new VigiaDoAusente({ snap: () => snap, set: (p) => (snap = { ...snap, ...p }), ir, consultar });
  vigia.ligar(0, TEMPO);
  return { vigia, ir, consultar, snap: () => snap, mudar: (p: Partial<SessaoSnapshot>) => (snap = { ...snap, ...p }) };
}

describe("VigiaDoAusente (a sessão da sala leva ao Ausente)", () => {
  it("no último minuto mostra quantos segundos faltam, e falar tira o aviso", () => {
    const v = montar();
    v.vigia.medir(29 * 60_000 + 1_000, []);
    expect(v.snap().ausenteEm).toBe(59);
    v.vigia.medir(29 * 60_000 + 2_000, ["eu"]);
    expect(v.snap().ausenteEm).toBeNull();
  });

  it("nos 30 minutos pede a ida uma vez só, e pede o estado na hora para o navegador seguir", async () => {
    const v = montar();
    v.vigia.medir(30 * 60_000, []);
    v.vigia.medir(30 * 60_000 + 300, []);
    await vi.waitFor(() => expect(v.consultar).toHaveBeenCalledTimes(1));
    expect(v.ir).toHaveBeenCalledTimes(1);
  });

  it("o pedido que falha recomeça a contagem de 30 minutos", async () => {
    const v = montar({}, vi.fn(async () => false));
    v.vigia.medir(30 * 60_000, []);
    await vi.waitFor(() => expect(v.ir).toHaveBeenCalledTimes(1));
    expect(v.consultar).not.toHaveBeenCalled();
    v.vigia.medir(31 * 60_000, []);
    expect(v.ir).toHaveBeenCalledTimes(1);
  });

  it("a fala de outra pessoa na sala não zera a contagem de quem está calado", async () => {
    const v = montar();
    v.vigia.medir(30 * 60_000, ["outro"]);
    await vi.waitFor(() => expect(v.ir).toHaveBeenCalledTimes(1));
  });

  it("quem compartilha a tela, a party e o próprio Ausente nunca pedem", () => {
    const tela = montar();
    tela.mudar({ compartilhando: true });
    const party = montar({ tipo: "party", canal: false });
    const ausente = montar({ ausente: true });
    for (const v of [tela, party, ausente]) {
      v.vigia.medir(2 * 60 * 60_000, []);
      expect(v.ir).not.toHaveBeenCalled();
      expect(v.snap().ausenteEm).toBeNull();
    }
  });

  it("fora da sala (saiu ou caiu) o vigia não conta", () => {
    const v = montar();
    v.mudar({ fase: "saiu" });
    v.vigia.medir(30 * 60_000, []);
    expect(v.ir).not.toHaveBeenCalled();
  });
});
