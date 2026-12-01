// Quem vê a página é admin (e não está no "ver como usuário comum")? Só então a aba Gráficos aceita ?linha e
// mostra a barra das versões. Para todo o resto, a página fica igual.

import "server-only";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";
import { NO_LAB, parseLabVariant, type TimelineLab } from "./lab";

async function isEffectiveAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const [{ data }, commonView] = await Promise.all([
    supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle(),
    getPreviewModeActive(),
  ]);
  return data?.is_admin === true && !commonView;
}

export async function timelineLabFor(linha: string | string[] | undefined): Promise<TimelineLab> {
  if (!(await isEffectiveAdmin())) return NO_LAB;
  return { admin: true, variant: parseLabVariant(linha) };
}
