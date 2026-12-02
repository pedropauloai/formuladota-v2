import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => undefined }));
vi.mock("@/actions/friends", () => ({ blockUser: vi.fn() }));
vi.mock("@/lib/cron/alert", () => ({ sendOpsAlert: vi.fn(async () => true) }));
vi.mock("./dados-sala", () => ({ banUser: vi.fn(), getMemberRow: vi.fn(async () => ({ status: "ativo" })), kickMember: vi.fn(), updateMember: vi.fn() }));
vi.mock("./dados-rtc", () => ({ openSessions: vi.fn(async () => []) }));
vi.mock("./estado", () => ({ forgetRoomState: vi.fn() }));
vi.mock("./lista-canais", () => ({ avisarCanais: vi.fn() }));
vi.mock("./realtime-api", () => ({ realtimeEnv: () => null }));
vi.mock("./sessoes", () => ({ closeUserSessions: vi.fn(), closeVoice: vi.fn(), cutSubscriptions: vi.fn(), revokeTurn: vi.fn() }));

import { sendOpsAlert } from "@/lib/cron/alert";
import type { CallContext } from "./contexto";
import { getMemberRow, updateMember } from "./dados-sala";
import { report, stageAction } from "./moderacao";

/** O banco de mentira: nenhuma denúncia na última hora, a gravação passa, os nomes existem e 10 pessoas falam. */
function banco(): CallContext["db"] {
  const respostas: Record<string, unknown> = {
    voice_room_reports: { count: 0, error: null },
    public_player_identities: { data: [{ id: "quem", username: "Quem" }, { id: "alvo", username: "Alvo" }], error: null },
    voice_room_members: { count: 10, error: null },
  };
  const from = (tabela: string) => {
    const consulta = {
      select: () => consulta,
      eq: () => consulta,
      gt: () => consulta,
      in: () => consulta,
      insert: async () => ({ error: null }),
      then: (ok: (r: unknown) => void) => ok(respostas[tabela]),
    };
    return consulta;
  };
  return { from } as unknown as CallContext["db"];
}

function contexto(isTest: boolean): CallContext {
  return {
    userId: "quem",
    room: {
      id: "sala", kind: "palco", title: "Live do PPA", status: "aberta", ownerId: "dono", isTest, maxMembers: 30,
      screenPolicy: "dono", audience: "todos", chatOpen: true, closesAt: "2100-01-01T00:00:00.000Z", voiceMode: "palco", channelPosition: 10, isAfk: false,
    },
    settings: { capGb30d: 800, videoMaxKbps: 6000, partyScreenEnabled: true, usageBytes30d: 0 },
    member: null,
    blocked: [],
    decision: { ok: true, role: "ouvinte" },
    db: banco(),
    now: new Date("2026-11-25T00:00:00.000Z"),
  };
}

describe("report: o aviso da denúncia", () => {
  afterEach(() => vi.clearAllMocks());

  it("denúncia em sala de teste vai ao canal de teste, sem marcar o PPA", async () => {
    expect(await report(contexto(true), { userId: "alvo", motivo: "spam", detalhes: "" })).toEqual({ ok: true });
    expect(sendOpsAlert).toHaveBeenCalledWith(expect.stringContaining("[TESTE]"), false, true);
  });

  it("denúncia de verdade vai ao canal de vendas, marcando o PPA", async () => {
    expect(await report(contexto(false), { userId: "alvo", motivo: "spam", detalhes: "" })).toEqual({ ok: true });
    expect(sendOpsAlert).toHaveBeenCalledWith(expect.stringContaining("Quem denunciou Alvo"), true, false);
  });
});

describe("stageAction: o palco não tem limite de pessoas (pedido do PPA de 30/11/2026)", () => {
  afterEach(() => vi.clearAllMocks());

  it("com 10 pessoas já falando, o dono chama mais uma ao palco", async () => {
    vi.mocked(getMemberRow).mockResolvedValueOnce({ role: "ouvinte", status: "ativo" });
    const ctx: CallContext = { ...contexto(false), userId: "dono", decision: { ok: true, role: "dono" } };
    expect(await stageAction(ctx, "alvo", "falar")).toEqual({ ok: true });
    expect(updateMember).toHaveBeenCalledWith(ctx.db, "sala", "alvo", { role: "falante", hand_raised_at: null });
  });
});
