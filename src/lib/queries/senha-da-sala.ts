// A senha da sala do Dota não sai mais na leitura das salas (migration 222): só a função senha_da_sala a devolve,
// e só para quem criou a sala, quem está no elenco e o admin. Para os demais ela volta vazia e a tela esconde o campo.

import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** A senha que a função devolveu, ou null quando não há o que mostrar. */
export function senhaVisivel(data: unknown): string | null {
  return typeof data === "string" && data.length > 0 ? data : null;
}

/** Pede a senha da sala com a sessão de quem está vendo. Visitante não chama (a função é só de logado). */
export async function senhaDaSala(supabase: ServerClient, lobbyId: string): Promise<string | null> {
  const { data } = await supabase.rpc("senha_da_sala" as never, { p_lobby: lobbyId } as never);
  return senhaVisivel(data);
}
