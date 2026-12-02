"use server";

// Server Action FORMULADOTA — criar lobby in-house.
// Phase 5 H3.1-H3.6: cria row em lobbies + chama bot Railway API.
//
// RLS gate: insert lobbies exige assinatura ativa + is_user_active(). Desde a migration 219 o usuário só
// grava as colunas do formulário (nome, senha, modo, dono); estado, senha depois de criada e o que o bot
// grava mudam pelo servidor (service role), depois de conferir quem pede.

import crypto from "node:crypto";
import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { botCreateLobby } from "@/lib/bot";
import { getFeatureFlags } from "@/lib/queries/feature-flags";

const inputSchema = z.object({
  name: z.string().min(3).max(60),
  gameMode: z.enum(["all_pick", "captains_mode", "random_draft", "single_draft"]),
  // Senha opcional — se vazia, geramos uma. Demais configs (servidor, visibilidade,
  // regras avançadas) são visuais por ora; o bot Steam vai consumi-las quando deployado.
  password: z.string().max(20).optional(),
});

const SALAS_PAUSADAS = "As salas estão pausadas: o bot que cria a sala no Dota está fora do ar.";

export type CreateLobbyResult =
  | { success: true; lobbyId: string; password: string }
  | { success: false; error: string };

export async function createLobby(formData: FormData): Promise<CreateLobbyResult> {
  const parsed = inputSchema.safeParse({
    name: formData.get("name"),
    gameMode: formData.get("gameMode"),
    password: formData.get("password") ?? undefined,
  });
  if (!parsed.success) return { success: false, error: "Dados inválidos." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  // Salas pausadas junto com a busca (flag fila_competitiva): é o bot do Dota que cria a sala.
  if (!(await getFeatureFlags()).fila_competitiva) {
    return { success: false, error: SALAS_PAUSADAS };
  }

  // Senha do lobby: usa a digitada (se válida) ou gera 8 chars hex.
  const custom = parsed.data.password?.trim();
  const password = custom && custom.length >= 4 ? custom : crypto.randomBytes(4).toString("hex");

  // INSERT lobby — RLS gate verifica a assinatura; o status nasce "pending" (padrão da coluna).
  const { data: lobby, error: insertErr } = await supabase
    .from("lobbies")
    .insert({
      name: parsed.data.name,
      password,
      game_mode: parsed.data.gameMode,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (insertErr || !lobby) {
    if (insertErr?.code === "42501") {
      return {
        success: false,
        error: "Criar salas exige assinatura ativa. Ative sua mensalidade pra hospedar.",
      };
    }
    console.error("[createLobby] insert falhou:", insertErr?.message);
    return { success: false, error: "Erro ao criar lobby. Tente novamente." };
  }

  // Chama bot Steam pra criar lobby Dota 2 GC
  const botResult = await botCreateLobby({
    lobbyId: lobby.id,
    name: parsed.data.name,
    password,
    gameMode: parsed.data.gameMode,
  });

  // BOT_NOT_CONFIGURED: bot ainda não foi deployado no Railway (pendência Pedro).
  // Em dev/staging marca o lobby como 'open' diretamente com steam_lobby_id placeholder
  // pra Pedro testar UI sem precisar do bot real. Em produção setar BOT_API_URL ativa
  // o fluxo real automaticamente.
  if (!botResult.success && botResult.error === "BOT_NOT_CONFIGURED") {
    // O estado da sala é do servidor: a linha acabou de ser criada por este usuário.
    await createServiceClient()
      .from("lobbies")
      .update({
        status: "open",
        steam_lobby_id: `DEV-${lobby.id.slice(0, 8)}`,
        bot_error: "Bot Steam não deployado — modo dev (lobby fictício pra testar UI)",
      })
      .eq("id", lobby.id);
    return { success: true, lobbyId: lobby.id, password };
  }

  // BOT_POOL_FULL: todos bots ocupados. V1 = 1 bot 'main', então só rola se ele
  // já está hospedando outro lobby. Cleanup row + mensagem amigável.
  if (!botResult.success && botResult.error === "BOT_POOL_FULL") {
    await supabase.from("lobbies").delete().eq("id", lobby.id);
    return {
      success: false,
      error:
        "Todos os bots Steam estão ocupados agora. Aguarde alguns minutos e tente de novo.",
    };
  }

  // Bot configurado mas chamada falhou (offline/timeout/erro Dota GC) — cleanup row.
  if (!botResult.success) {
    await supabase.from("lobbies").delete().eq("id", lobby.id);
    return { success: false, error: botResult.error };
  }

  return { success: true, lobbyId: lobby.id, password };
}

const updateSchema = z.object({
  lobbyId: z.string().uuid(),
  name: z.string().min(3).max(60),
  gameMode: z.enum(["all_pick", "captains_mode", "random_draft", "single_draft"]),
  password: z.string().max(20).optional(),
});

// Editar configurações de uma sala existente (só o líder, garantido por created_by + RLS).
export async function updateLobbySettings(
  formData: FormData
): Promise<CreateLobbyResult> {
  const parsed = updateSchema.safeParse({
    lobbyId: formData.get("lobbyId"),
    name: formData.get("name"),
    gameMode: formData.get("gameMode"),
    password: formData.get("password") ?? undefined,
  });
  if (!parsed.success) return { success: false, error: "Dados inválidos." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  const update: { name: string; game_mode: string; password?: string } = {
    name: parsed.data.name,
    game_mode: parsed.data.gameMode,
  };
  const custom = parsed.data.password?.trim();
  if (custom && custom.length >= 4) update.password = custom;

  // A senha só muda pelo servidor (migration 219); o filtro por created_by garante que é o líder.
  const { error } = await createServiceClient()
    .from("lobbies")
    .update(update)
    .eq("id", parsed.data.lobbyId)
    .eq("created_by", user.id);

  if (error) {
    console.error("[updateLobbySettings] update falhou:", error.message);
    return { success: false, error: "Erro ao salvar as configurações." };
  }
  return { success: true, lobbyId: parsed.data.lobbyId, password: custom ?? "" };
}

export async function cancelLobby(formData: FormData): Promise<void> {
  const lobbyId = formData.get("lobbyId");
  if (typeof lobbyId !== "string") return;

  const supabase = await createClient();
  // DELETE FROM lobbies — cascade lobby_players + trigger libera bot.
  // Lobby some completamente — não pode existir sala sem dono.
  await supabase.from("lobbies").delete().eq("id", lobbyId);

  redirect("/ranked-com-pro?play=lobbies-list");
}
