// Enquete da Liga: leitura e gravação em poll_votes (migrations 180 e 260), só pela service role: a tabela
// não tem política e anon e authenticated não têm permissão nela. Quem decide quem vota é a server
// action (src/actions/enquete.ts). A lista pública de quem quer jogar sai da função quem_quer_jogar,
// que devolve só o nick e a foto de quem votou Sim logado com o aviso na tela.
// Tempo real, sem cache: são contagens pelo índice numa tabela pequena, e quem vota precisa ver o
// próprio voto e o próprio nome na lista na hora.

import "server-only";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { enqueteLigaChave } from "./chave";
import {
  AVISO_LISTA,
  chaveDoVoto,
  estadoParaQuemVe,
  lerIdDoAparelho,
  lerQuemQuerJogar,
  naListaDeQuemVe,
  votoDeQuemVe,
  type EnqueteEstado,
  type QuemQuerJogar,
  type Resposta,
} from "./liga";

/** Cookie httpOnly com o id aleatório do aparelho do visitante (o voto sem login). */
export const COOKIE_APARELHO = "fd_aparelho";
const UM_ANO_S = 60 * 60 * 24 * 365;
/** A lista inteira cabe numa página: a meta é 50, e a função corta em 200. */
const LIMITE_DA_LISTA = 200;

type Db = ReturnType<typeof createServiceClient>;

interface Votante {
  userId: string | null;
  aparelhoId: string | null;
}

interface LinhaDoVoto {
  voter_key: string;
  answer: string;
  lista_publica_em: string | null;
}

/** A enquete que este servidor usa (a de produção, ou a de teste no servidor local do e2e). */
export function chaveDaEnquete(): string {
  return enqueteLigaChave({ NODE_ENV: process.env.NODE_ENV, ENQUETE_CHAVE: process.env.ENQUETE_CHAVE });
}

async function contar(db: Db, resposta: Resposta): Promise<number> {
  const { count, error } = await db
    .from("poll_votes")
    .select("voter_key", { count: "exact", head: true })
    .eq("poll_key", chaveDaEnquete())
    .eq("answer", resposta);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function votosDe(db: Db, chaves: string[]): Promise<LinhaDoVoto[]> {
  if (chaves.length === 0) return [];
  const { data, error } = await db
    .from("poll_votes")
    .select("voter_key, answer, lista_publica_em")
    .eq("poll_key", chaveDaEnquete())
    .in("voter_key", chaves);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Aparelho do visitante lido do cookie (o Server Component só lê; quem cria é a server action). */
export async function lerAparelho(): Promise<string | null> {
  return lerIdDoAparelho((await cookies()).get(COOKIE_APARELHO)?.value);
}

/** Cria o id do aparelho do visitante: aleatório, httpOnly e válido por um ano. */
export async function criarAparelho(): Promise<string> {
  const id = crypto.randomUUID();
  (await cookies()).set(COOKIE_APARELHO, id, {
    path: "/",
    maxAge: UM_ANO_S,
    sameSite: "lax",
    httpOnly: true,
    secure: publicEnv.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
  });
  return id;
}

/** Estado para quem vê. Null se o banco falhar: a coluna some com o card em vez de mostrar número errado. */
export async function lerEnqueteLiga({ userId, aparelhoId }: Votante, isAdmin: boolean): Promise<EnqueteEstado | null> {
  const db = createServiceClient();
  const chaveConta = userId ? chaveDoVoto({ userId }) : null;
  const chaveAparelho = aparelhoId ? chaveDoVoto({ aparelhoId }) : null;
  try {
    const [sim, talvez, nao, meus] = await Promise.all([
      contar(db, "sim"),
      isAdmin ? contar(db, "talvez") : Promise.resolve(0),
      isAdmin ? contar(db, "nao") : Promise.resolve(0),
      votosDe(db, [chaveConta, chaveAparelho].filter((c): c is string => c !== null)),
    ]);
    const minha = votoDeQuemVe(meus, chaveConta, chaveAparelho);
    return estadoParaQuemVe({ sim, talvez, nao }, minha, isAdmin, naListaDeQuemVe(meus, chaveConta));
  } catch (err) {
    console.error("[enquete] ler falhou:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * O que o card e a /liga recebem do servidor, para quem abre a página (a conta logada, se houver, e o aparelho do
 * cookie): o voto, a lista pública e se a pessoa está logada. Null se o banco falhar.
 */
export async function lerEnqueteComLista(
  isAdmin: boolean
): Promise<{ estado: EnqueteEstado; lista: QuemQuerJogar[]; logado: boolean } | null> {
  const [user, aparelhoId, lista] = await Promise.all([getCurrentUser(), lerAparelho(), lerListaQuemQuerJogar()]);
  const estado = await lerEnqueteLiga({ userId: user?.id ?? null, aparelhoId }, isAdmin);
  return estado ? { estado, lista, logado: user !== null } : null;
}

/**
 * A lista pública de quem quer jogar, do aceite mais recente ao mais antigo. Lida com a sessão de quem vê (a
 * função é aberta a visitante e logado e devolve só nick e foto). Vazia se o banco falhar: a lista some, o resto fica.
 */
export async function lerListaQuemQuerJogar(): Promise<QuemQuerJogar[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "quem_quer_jogar" as never,
    { p_enquete: chaveDaEnquete(), p_limite: LIMITE_DA_LISTA } as never
  );
  if (error) {
    console.error("[enquete] ler a lista falhou:", error.message);
    return [];
  }
  return lerQuemQuerJogar(data);
}

/**
 * Grava ou troca o voto. Logado vota pela conta, e o voto que o mesmo aparelho deu antes de entrar
 * sai, para a pessoa não contar duas vezes. O Sim da conta dado com o aviso na tela (lista) grava o
 * aceite da lista pública; qualquer outro voto apaga o aceite. Devolve false se o banco recusar.
 */
export async function gravarVoto(
  { userId, aparelhoId }: Votante,
  resposta: Resposta,
  { lista }: { lista: boolean } = { lista: false }
): Promise<boolean> {
  const voterKey = userId ? chaveDoVoto({ userId }) : aparelhoId ? chaveDoVoto({ aparelhoId }) : null;
  if (!voterKey) return false;
  const aceite = Boolean(userId) && resposta === "sim" && lista;
  const db = createServiceClient();
  const { error } = await db.from("poll_votes").upsert(
    {
      poll_key: chaveDaEnquete(),
      voter_key: voterKey,
      user_id: userId,
      answer: resposta,
      lista_publica_em: aceite ? new Date().toISOString() : null,
      lista_publica_aviso: aceite ? AVISO_LISTA : null,
    },
    { onConflict: "poll_key,voter_key" }
  );
  if (error) {
    console.error("[enquete] gravar voto falhou:", error.message);
    return false;
  }
  if (userId && aparelhoId) {
    const { error: absorver } = await db
      .from("poll_votes")
      .delete()
      .eq("poll_key", chaveDaEnquete())
      .eq("voter_key", chaveDoVoto({ aparelhoId }));
    if (absorver) console.error("[enquete] tirar o voto do aparelho falhou:", absorver.message);
  }
  return true;
}

/** Tira o nome da conta da lista pública e mantém o voto. Devolve false se o banco recusar. */
export async function tirarDaLista(userId: string): Promise<boolean> {
  const db = createServiceClient();
  const { error } = await db
    .from("poll_votes")
    .update({ lista_publica_em: null, lista_publica_aviso: null })
    .eq("poll_key", chaveDaEnquete())
    .eq("voter_key", chaveDoVoto({ userId }));
  if (error) {
    console.error("[enquete] tirar da lista falhou:", error.message);
    return false;
  }
  return true;
}
