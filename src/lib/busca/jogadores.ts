// A busca de jogador do site pelo nick: só o que já é público, o nick e a foto, pela view public_player_identities (a
// mesma do ranking e do cartão), com a identidade resolvida pela fonte única (getIdentityMap). Nada de e-mail nem de id
// na resposta: o endereço do perfil já identifica a pessoa. Server-only.

import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap } from "@/lib/queries/identities";
import { escaparLike, limparNick, ordenarPorNick, type JogadorBusca } from "./jogadores-regras";

export const LIMITE_JOGADORES = 8;
// O banco devolve na ordem que quiser: lê mais que o limite e ordena aqui (nick igual, começo, pedaço).
const LEITURA = 30;

interface Linha {
  id: string | null;
  handle: string | null;
}

export async function buscarJogadores(texto: string): Promise<JogadorBusca[]> {
  const nick = limparNick(texto);
  if (!nick) return [];
  const supabase = await createClient();
  const padrao = `%${escaparLike(nick)}%`;
  // Pelo nick e pelo endereço do perfil (o handle não tem acento: "joao" acha "João").
  const [porNick, porEndereco] = await Promise.all([
    supabase.from("public_player_identities").select("id, handle").ilike("username", padrao).limit(LEITURA),
    supabase.from("public_player_identities").select("id, handle").ilike("handle", padrao).limit(LEITURA),
  ]);
  const falha = porNick.error ?? porEndereco.error;
  if (falha) throw new Error(`buscar jogador falhou: ${falha.message}`);
  const porId = new Map<string, Linha>();
  for (const linha of [...(porNick.data ?? []), ...(porEndereco.data ?? [])]) if (linha.id) porId.set(linha.id, linha);
  if (porId.size === 0) return [];
  const identidades = await getIdentityMap(supabase, [...porId.keys()]);
  const achados = [...porId.values()].flatMap((linha) => {
    const identidade = linha.id ? identidades.get(linha.id) : undefined;
    if (!linha.id || !identidade) return [];
    const href = linha.handle ? `/perfil/${linha.handle}` : `/perfil/u/${linha.id}`;
    return [{ nome: identidade.name, avatar: identidade.avatarUrl, href }];
  });
  return ordenarPorNick(nick, achados).slice(0, LIMITE_JOGADORES);
}
