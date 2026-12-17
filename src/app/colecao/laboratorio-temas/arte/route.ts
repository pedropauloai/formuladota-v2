import { getAdminCollectionOwner } from "@/lib/admin/cosmetics-collection";
import { createClient } from "@/lib/supabase/server";
import { WORKSHOP_ATLAS } from "./atlas";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !await getAdminCollectionOwner(db, user.id)) return new Response(null, { status: 404, headers: privateHeaders });
  return new Response(Uint8Array.from(atob(WORKSHOP_ATLAS), char => char.charCodeAt(0)), {
    headers: { ...privateHeaders, "Content-Type": "image/webp" },
  });
}
