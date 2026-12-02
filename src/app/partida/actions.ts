"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

type ClienteDaSessao = Awaited<ReturnType<typeof createClient>>;

// Quem pode mexer na sala: quem a criou ou o admin. Desde a migration 219 o estado e a senha da sala só
// mudam pelo servidor (service role), então a regra que antes era da RLS fica aqui, antes de gravar.
async function podeMexerNaSala(supabase: ClienteDaSessao, lobbyId: string, userId: string): Promise<boolean> {
  const [{ data: lobby }, { data: perfil }] = await Promise.all([
    supabase.from("lobbies").select("created_by").eq("id", lobbyId).maybeSingle(),
    supabase.from("profiles").select("is_admin").eq("id", userId).maybeSingle(),
  ]);
  return !!lobby && (lobby.created_by === userId || perfil?.is_admin === true);
}

// Define a senha do lobby Steam exibida na página da partida (o criador ou o admin).
export async function setLobbyPassword(
  lobbyId: string,
  password: string
): Promise<{ success: boolean; error?: string }> {
  const clean = password.trim();
  if (clean.length < 1 || clean.length > 32) {
    return { success: false, error: "Senha deve ter de 1 a 32 caracteres." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  if (!(await podeMexerNaSala(supabase, lobbyId, user.id))) {
    return { success: false, error: "Você não tem permissão pra editar esta sala." };
  }
  const { error } = await createServiceClient().from("lobbies").update({ password: clean }).eq("id", lobbyId);
  if (error) return { success: false, error: "Erro ao salvar a senha." };

  revalidatePath(`/partida/${lobbyId}`);
  return { success: true };
}

// Descarta a partida: marca lobbies.status='cancelled'. É o sinal que o bot Steam
// (bot-server.js) detecta no poll pra expulsar todos e finalizar o lobby Steam.
// Mesma regra do setLobbyPassword: só o criador OU o admin.
export async function discardMatch(
  lobbyId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  if (!(await podeMexerNaSala(supabase, lobbyId, user.id))) {
    return { success: false, error: "Você não tem permissão pra descartar esta partida." };
  }
  const { error } = await createServiceClient().from("lobbies").update({ status: "cancelled" }).eq("id", lobbyId);
  if (error) return { success: false, error: "Erro ao descartar a partida." };

  // Limpa a FILA dos jogadores dessa partida: sem isso, as entradas match_queue
  // ficam 'matched' apontando pro lobby cancelado e o usuário fica preso no "Voltar à
  // partida". match_queue só tem RLS self (cada user mexe na própria), então a limpeza
  // de TODOS os jogadores usa service client — sistêmica, e só roda APÓS a autorização
  // (criador ou admin) conferida acima.
  try {
    const service = createServiceClient();
    await service
      .from("match_queue")
      .update({ status: "cancelled" })
      .eq("matched_lobby_id", lobbyId);
  } catch (e) {
    console.error("[discardMatch] limpeza de match_queue falhou:", e);
  }

  revalidatePath(`/partida/${lobbyId}`);
  return { success: true };
}
