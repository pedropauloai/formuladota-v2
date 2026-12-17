import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";
import { isAdminPlateModel } from "@/lib/cosmetics-admin-catalog";
import { COSMETIC_SLOTS, type CosmeticSlot } from "@/lib/cosmetics";

const COOKIE = "fd_admin_collection_v1";
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const ITEM = /^(?:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|admin:[a-z0-9:-]{1,96})$/i;
export type AdminCosmeticSlot = CosmeticSlot | "entry";
type Picks = Partial<Record<AdminCosmeticSlot, string>>;
export function adminCosmeticSlot(item: { slot: CosmeticSlot; assetRef: Record<string, unknown> }): AdminCosmeticSlot {
  return item.slot === "name_effect" && item.assetRef.kind === "admin-entry" ? "entry" : item.slot;
}
type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** Private, non-authoritative appearance choices. The cookie never grants ownership. */
export function decodeAdminCosmeticPicks(raw: string | undefined, ownerId: string): Picks {
  if (!raw || raw.length > 1800) return {};
  try {
    const data = JSON.parse(raw) as { owner?: string; picks?: Picks } | null;
    if (!data || data.owner !== ownerId || !data.picks) return {};
    const result: Picks = {};
    for (const slot of [...COSMETIC_SLOTS, "entry"] as const) {
      const id = data.picks[slot];
      if (typeof id === "string" && ITEM.test(id)) result[slot] = id;
    }
    // The older browser stored a second nameplate in a private entry slot.
    // A selected plate takes precedence; an entry alone retains its matching look.
    const legacy = /^admin:entry-(.+)$/.exec(result.entry ?? "")?.[1];
    if (!result.name_effect && isAdminPlateModel(legacy)) {
      result.name_effect = `admin:plate-${legacy}`;
    }
    delete result.entry;
    return result;
  } catch {
    return {};
  }
}

/** Existing administrator and exact owner's authenticated account, checked on every request. */
export const getAdminCollectionOwner = cache(async (
  db: ServerClient, userId: string
): Promise<string | null> => {
  const configured = process.env.ADMIN_COSMETICS_OWNER_ID?.toLowerCase();
  if (!configured || !UUID.test(configured) || configured !== userId.toLowerCase()) return null;
  const [{ data, error }, preview] = await Promise.all([
    db.from("profiles").select("is_admin").eq("id", userId).maybeSingle(),
    getPreviewModeActive(),
  ]);
  return !error && data?.is_admin === true && !preview ? userId : null;
});

export async function readAdminCollectionPicks(ownerId: string): Promise<Picks> {
  return decodeAdminCosmeticPicks((await cookies()).get(COOKIE)?.value, ownerId);
}

export async function saveAdminCollectionPick(ownerId: string, slot: AdminCosmeticSlot, itemId: string) {
  const picks = await readAdminCollectionPicks(ownerId);
  if (picks[slot] === itemId) delete picks[slot];
  else picks[slot] = itemId;
  (await cookies()).set(COOKIE, JSON.stringify({ owner: ownerId, picks }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 180,
  });
}
