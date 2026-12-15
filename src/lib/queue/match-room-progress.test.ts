import { describe, expect, it } from "vitest";
import { matchRoomProgress } from "./match-room-progress";

const pending = { status: "open", steam_lobby_id: null, dota_match_id: null, bot_error: null };

describe("progresso da sala do Find", () => {
  it.each([null, "created", "DEV-123", "0000000000", "1e10"])("não confirma sala sem ID Steam (%s)", (steam_lobby_id) => {
    expect(matchRoomProgress({ ...pending, steam_lobby_id })).toEqual({ routeId: null, phase: "waiting" });
  });

  it("distingue a sala Steam da rota canônica da partida", () => {
    const steam_lobby_id = "155555551234567890";
    expect(matchRoomProgress({ ...pending, steam_lobby_id })).toEqual({ routeId: null, phase: "lobby_registered" });
    expect(matchRoomProgress({ ...pending, steam_lobby_id, dota_match_id: "9999999999" })).toEqual({
      routeId: "9999999999", phase: "lobby_registered",
    });
  });

  it("não aceita uma rota falsa nem um ID de sala como ID de partida", () => {
    expect(matchRoomProgress({ ...pending, dota_match_id: "created" }).routeId).toBeNull();
    expect(matchRoomProgress({ ...pending, dota_match_id: "0000000000" }).routeId).toBeNull();
    expect(matchRoomProgress({ ...pending, dota_match_id: "1/../liga" }).routeId).toBeNull();
  });

  it("a gravação do ID pode anteceder o início da partida", () => {
    const row = { ...pending, dota_match_id: "9999999999", steam_lobby_id: "155555551234567890" };
    expect(matchRoomProgress(row).phase).toBe("lobby_registered");
    expect(matchRoomProgress({ ...row, status: "in_progress" })).toEqual({
      routeId: "9999999999", phase: "in_progress",
    });
  });

  it("trata falha como terminal mesmo sem texto ou com ID antigo", () => {
    expect(matchRoomProgress({ ...pending, status: "bot_unavailable" })).toEqual({ routeId: null, phase: "unavailable" });
    expect(matchRoomProgress({ ...pending, steam_lobby_id: "155555551234567890", bot_error: "Teste local" })).toEqual({
      routeId: null, phase: "unavailable",
    });
  });

  it.each(["cancelled", "completed"])("não manda de volta à sala %s", status => {
    expect(matchRoomProgress({ ...pending, status, dota_match_id: "9999999999" })).toEqual({ routeId: null, phase: "closed" });
  });
});
