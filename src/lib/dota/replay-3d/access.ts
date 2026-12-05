import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { replay3DAssetsApproved } from "./asset-policy";
import { replay3DEnabled } from "./config";

// This server check guards both the menu and every asset request. No storage URL
// or authorization is handed to the browser, so switching off stops new reads.
export const canReadReplay3DAssets = cache(async () => {
  if (!replay3DAssetsApproved()) return false;
  try {
      const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    return !error && !!data.user && await hasActiveBattlepass(data.user.id);
  } catch {
    return false;
  }
});

export async function canWatchReplay3D(matchId: string) {
  return replay3DEnabled(matchId) && await canReadReplay3DAssets();
}
