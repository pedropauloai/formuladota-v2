"use server";

// Server Actions do lobby — entrar/sair time, iniciar partida, sair do lobby.
// RLS de lobby_players (Migration 011) força auth.uid() = user_id.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { botInviteToLobby } from "@/lib/bot";
import { getFeatureFlags } from "@/lib/queries/feature-flags";

export type ActionResult = { success: true } | { success: false; error: string };

/**
 * Entra em um time específico do lobby (radiant/dire/spectator).
 * Se já está em outro time, troca via UPDATE; se não está, INSERT.
 */
export async function joinTeam(input: {
  lobbyId: string;
  team: "radiant" | "dire" | "spectator";
  /** Posição FIXA escolhida (0-based). Obrigatório pra radiant/dire; ignorado pra spectator. */
  slot?: number;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  // Salas pausadas junto com a busca (flag fila_competitiva): sem o bot, a sala cheia não vira partida.
  const flags = await getFeatureFlags();
  if (!flags.fila_competitiva) {
    return { success: false, error: "As salas estão pausadas: o bot que cria a sala no Dota está fora do ar." };
  }

  const { data: lobby } = await supabase
    .from("lobbies")
    .select("status, max_players")
    .eq("id", input.lobbyId)
    .single();
  if (!lobby) return { success: false, error: "Lobby não encontrado." };
  if (lobby.status !== "open" && lobby.status !== "pending") {
    return { success: false, error: "Lobby não aceita mais jogadores." };
  }

  // Slot fixo por posição (Pedro 2026-06-11): jogador escolhe a POS específica
  // (pode entrar na POS 4 com a 1-3 vazias). Valida range; a ocupação é
  // garantida pelo índice único parcial (migration 048) — race-safe.
  let targetSlot: number | null = null;
  if (input.team !== "spectator") {
    const teamLimit = Math.floor(lobby.max_players / 2);
    if (
      input.slot == null ||
      !Number.isInteger(input.slot) ||
      input.slot < 0 ||
      input.slot >= teamLimit
    ) {
      return { success: false, error: "Escolha um slot válido." };
    }
    targetSlot = input.slot;
  }

  // Já está no lobby? Update team. Senão insert.
  const { data: existing } = await supabase
    .from("lobby_players")
    .select("user_id")
    .eq("lobby_id", input.lobbyId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    // .select() força o retorno das linhas afetadas: UPDATE bloqueado por RLS
    // não dá erro — afeta 0 linhas em silêncio. Foi exatamente esse bug que
    // deixou "trocar de time" quebrado até a migration 047 (policy de UPDATE
    // ausente). Com o check de 0 linhas, regressão futura grita em vez de
    // reportar sucesso falso.
    const { data: updated, error } = await supabase
      .from("lobby_players")
      .update({ team: input.team, slot: targetSlot })
      .eq("lobby_id", input.lobbyId)
      .eq("user_id", user.id)
      .select("user_id");
    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "Slot já ocupado — escolha outro." };
      }
      return { success: false, error: "Erro ao trocar de slot." };
    }
    if (!updated || updated.length === 0) {
      return {
        success: false,
        error: "Troca de slot não aplicada (permissão no banco). Avise o admin.",
      };
    }
  } else {
    const { error } = await supabase.from("lobby_players").insert({
      lobby_id: input.lobbyId,
      user_id: user.id,
      team: input.team,
      slot: targetSlot,
    });
    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "Slot já ocupado — escolha outro." };
      }
      // A regra do banco pede conta ativa e, com o quiz ligado, doutrina (nível 6) ou permissão.
      if (error.code === "42501") {
        return {
          success: false,
          error: flags.doctrine_quiz
            ? "Para entrar em sala, conclua a doutrina (nível 6) ou tenha uma permissão de partida."
            : "Sua conta está suspensa e não pode entrar em salas agora.",
        };
      }
      return { success: false, error: "Erro ao entrar no slot." };
    }
  }

  // Auto-invite via GC: só pra teams (radiant/dire), não pra spectator.
  // Fire-and-forget — invite é melhor-esforço. Se bot offline ou Dota fechado
  // no client do user, fluxo continua válido (senha visível no painel da sala).
  if (input.team !== "spectator") {
    const { data: steamLink } = await supabase
      .from("steam_links")
      .select("steam_id_64")
      .eq("user_id", user.id)
      .single();
    if (steamLink?.steam_id_64) {
      void botInviteToLobby({
        lobbyId: input.lobbyId,
        steamId64: steamLink.steam_id_64,
      }).catch((err) => {
        console.error("[joinTeam] invite GC falhou:", err);
      });
    }
  }

  revalidatePath(`/lobbies/${input.lobbyId}`);
  return { success: true };
}

/**
 * Sai do lobby. Comportamento depende se user é o líder e se há outros membros:
 * - Líder saindo COM outros → transfere capitania pro mais antigo (UPDATE
 *   lobbies.created_by) + DELETE lobby_player do líder. Lobby continua.
 * - Líder saindo SOZINHO → DELETE FROM lobbies (cascade limpa lobby_players +
 *   trigger 020 libera bot do pool). Lobby descartado.
 * - Member/spectator saindo → DELETE FROM lobby_players (lobby continua).
 */
export async function leaveLobby(formData: FormData): Promise<void> {
  const lobbyId = formData.get("lobbyId");
  if (typeof lobbyId !== "string") return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { data: lobby } = await supabase
    .from("lobbies")
    .select("created_by")
    .eq("id", lobbyId)
    .single();

  if (lobby?.created_by === user.id) {
    // Líder — checa se tem outros membros pra transferir capitania
    const { data: nextLeader } = await supabase
      .from("lobby_players")
      .select("user_id")
      .eq("lobby_id", lobbyId)
      .neq("user_id", user.id)
      .order("joined_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextLeader) {
      // Transfere capitania pro mais antigo + remove o líder antigo do roster
      await supabase
        .from("lobbies")
        .update({ created_by: nextLeader.user_id })
        .eq("id", lobbyId);
      await supabase
        .from("lobby_players")
        .delete()
        .eq("lobby_id", lobbyId)
        .eq("user_id", user.id);
    } else {
      // Sozinho → descarta lobby (cascade + trigger libera bot)
      await supabase.from("lobbies").delete().eq("id", lobbyId);
    }
  } else {
    // Member/spectator → só remove o player
    await supabase
      .from("lobby_players")
      .delete()
      .eq("lobby_id", lobbyId)
      .eq("user_id", user.id);
  }

  redirect("/ranked-com-pro?play=lobbies-list");
}

/**
 * Inicia a partida — só o líder pode chamar. Atualiza status='in_progress'.
 * Em produção (bot configurado) chamará bot.startMatch — V2.
 */
export async function startMatch(input: {
  lobbyId: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado." };

  const { data: lobby } = await supabase
    .from("lobbies")
    .select("created_by, status")
    .eq("id", input.lobbyId)
    .single();
  if (!lobby) return { success: false, error: "Lobby não encontrado." };
  if (lobby.created_by !== user.id) {
    return { success: false, error: "Apenas o líder pode iniciar." };
  }
  if (lobby.status !== "open") {
    return { success: false, error: "Lobby não está aberto." };
  }

  // O estado da sala muda só pelo servidor (migration 219), depois de conferir acima que é o líder.
  const { error } = await createServiceClient()
    .from("lobbies")
    .update({ status: "in_progress" })
    .eq("id", input.lobbyId)
    .eq("created_by", user.id)
    .eq("status", "open");
  if (error) return { success: false, error: "Erro ao iniciar partida." };

  revalidatePath(`/lobbies/${input.lobbyId}`);
  return { success: true };
}

/**
 * Encerra o lobby (líder/admin). DELETE FROM lobbies + cascade lobby_players +
 * trigger libera bot. Lobby some completamente — não pode existir sala sem dono.
 */
export async function cancelLobby(formData: FormData): Promise<void> {
  const lobbyId = formData.get("lobbyId");
  if (typeof lobbyId !== "string") return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Auditoria 2026-07-03: exige que o chamador seja o líder do lobby (ou admin).
  // Antes o DELETE era disparado sem checagem no código, dependendo só da RLS —
  // além de risco de defesa-em-profundidade, retornava "sucesso" silencioso.
  const { data: lobby } = await supabase
    .from("lobbies")
    .select("created_by")
    .eq("id", lobbyId)
    .single();
  if (!lobby) redirect("/ranked-com-pro?play=lobbies-list");

  let allowed = lobby.created_by === user.id;
  if (!allowed) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .single();
    allowed = profile?.is_admin === true;
  }
  if (!allowed) redirect(`/lobbies/${lobbyId}`);

  await supabase.from("lobbies").delete().eq("id", lobbyId);

  redirect("/ranked-com-pro?play=lobbies-list");
}
