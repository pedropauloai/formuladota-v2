// Só o ID registrado do Dota é evidência de sala criada, não o estado "open" no site
// nem o placeholder "created" do worker. Mesmo um ID não confirma entrega de convite.
export type MatchRoomPhase = "waiting" | "lobby_registered" | "in_progress" | "unavailable" | "closed";

export interface MatchRoomProgress {
  routeId: string | null;
  phase: MatchRoomPhase;
}

interface RoomRow {
  status: string | null;
  steam_lobby_id: string | null;
  dota_match_id: string | null;
  bot_error: string | null;
}

function numericId(value: string | null | undefined): string | null {
  return value && /^[1-9]\d{5,19}$/.test(value) ? value : null;
}

export function matchRoomProgress(row: RoomRow | null | undefined): MatchRoomProgress {
  if (row?.status === "cancelled" || row?.status === "completed") return { routeId: null, phase: "closed" };
  if (row?.status === "bot_unavailable" || row?.bot_error) return { routeId: null, phase: "unavailable" };
  const routeId = numericId(row?.dota_match_id);
  if (row?.status === "in_progress") return { routeId, phase: "in_progress" };
  return {
    routeId,
    phase: numericId(row?.steam_lobby_id) ? "lobby_registered" : "waiting",
  };
}
