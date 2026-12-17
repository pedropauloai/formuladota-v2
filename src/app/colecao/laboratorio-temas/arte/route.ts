import { getAdminCollectionOwner } from "@/lib/admin/cosmetics-collection";
import { createClient } from "@/lib/supabase/server";
import { WORKSHOP_MINI_ATLAS } from "./mini-atlas";
import { WORKSHOP_ATLAS } from "./atlas";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !await getAdminCollectionOwner(db, user.id)) return new Response(null, { status: 404, headers: privateHeaders });
  const formato = new URL(request.url).searchParams.get("formato");
  if (formato !== null && formato !== "mini") return new Response(null, { status: 404, headers: privateHeaders });
  const asset = formato === "mini" ? WORKSHOP_MINI_ATLAS : WORKSHOP_ATLAS;
  return new Response(Uint8Array.from(atob(asset), char => char.charCodeAt(0)), {
    headers: { ...privateHeaders, "Content-Type": "image/webp" },
  });
}
