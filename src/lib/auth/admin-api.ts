import "server-only";

// Conferência de admin para rotas de API: o mesmo critério da página do admin
// (sessão Supabase + profiles.is_admin), mas com erro em JSON no lugar de redirect.
// Usar em rotas que só o admin logado pode chamar; nunca como barreira de página
// (para página, requireAdminPage).

import { createClient } from "@/lib/supabase/server";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";

export type AdminApiAuth = { ok: true; userId: string } | { ok: false; status: 401 | 403; error: string };

/** Devolve o id do admin logado; quem não é admin (ou está no modo de prévia) não passa. */
export async function requireAdminApi(): Promise<AdminApiAuth> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, status: 401, error: "login" };

  const [{ data: profile }, previewActive] = await Promise.all([
    supabase.from("profiles").select("is_admin").eq("id", user.id).single(),
    getPreviewModeActive(),
  ]);
  if (profile?.is_admin !== true || previewActive) return { ok: false, status: 403, error: "admin" };
  return { ok: true, userId: user.id };
}
