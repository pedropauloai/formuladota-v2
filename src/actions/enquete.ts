"use server";

// Voto na enquete da Liga do FORMULADOTA (coluna direita e /liga, flag enquete_liga). Um clique e sem login:
// quem está logado vota pela conta; o visitante, pelo id aleatório do aparelho (cookie httpOnly).
// O Sim da conta dado com o aviso na tela ("lista": true) põe o nick e a foto na lista pública de quem quer
// jogar; o cliente antigo, sem o aviso, não manda "lista" e o voto fica fora dela (migration 260).

import { headers } from "next/headers";
import { z } from "zod";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";
import { allowRequest, clientIp } from "@/lib/loja/rate-limit";
import { RESPOSTAS, type EnqueteEstado, type QuemQuerJogar } from "@/lib/enquete/liga";
import {
  criarAparelho,
  gravarVoto,
  lerAparelho,
  lerEnqueteLiga,
  lerListaQuemQuerJogar,
  tirarDaLista,
} from "@/lib/enquete/server";

const votoSchema = z.object({ resposta: z.enum(RESPOSTAS), lista: z.boolean().optional() });

export type ErroDoVoto = "fechada" | "limite" | "falhou" | "entrar";
export type VotoResultado =
  | { ok: true; estado: EnqueteEstado | null; lista: QuemQuerJogar[] }
  | { ok: false; erro: ErroDoVoto };

/** Admin vê Talvez e Não; no "ver como usuário comum" ele vê o que o jogador vê, como no shell. */
async function quemVotaEhAdmin(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  return data?.is_admin === true && !(await getPreviewModeActive());
}

/** Freio de abuso por IP, o mesmo para votar e para tirar o nome: trocar de resposta não infla nada. */
async function dentroDoLimite(): Promise<{ ip: string; ok: boolean }> {
  const ip = clientIp(await headers());
  return { ip, ok: allowRequest("enquete", ip, 30, 60_000) };
}

export async function votarNaEnqueteLiga(input: unknown): Promise<VotoResultado> {
  const parsed = votoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, erro: "falhou" };
  if (!(await getFeatureFlags()).enquete_liga) return { ok: false, erro: "fechada" };

  const { ip, ok } = await dentroDoLimite();
  if (!ok) return { ok: false, erro: "limite" };

  const user = await getCurrentUser();
  let aparelhoId = await lerAparelho();
  if (!user && !aparelhoId) {
    // Aparelho novo infla o número: tem freio próprio.
    if (!allowRequest("enquete-aparelho", ip, 10, 10 * 60_000)) return { ok: false, erro: "limite" };
    aparelhoId = await criarAparelho();
  }

  const userId = user?.id ?? null;
  const lista = parsed.data.lista === true;
  if (!(await gravarVoto({ userId, aparelhoId }, parsed.data.resposta, { lista }))) return { ok: false, erro: "falhou" };

  const isAdmin = user ? await quemVotaEhAdmin(user.id) : false;
  // Logado: o voto do aparelho acabou de ser absorvido pelo da conta, então a leitura usa só a conta.
  const [estado, nomes] = await Promise.all([
    lerEnqueteLiga({ userId, aparelhoId: user ? null : aparelhoId }, isAdmin),
    lerListaQuemQuerJogar(),
  ]);
  return { ok: true, estado, lista: nomes };
}

/** Tira o nome da lista pública e mantém o Sim. Só para quem está logado. */
export async function sairDaListaDaLiga(): Promise<VotoResultado> {
  if (!(await getFeatureFlags()).enquete_liga) return { ok: false, erro: "fechada" };
  if (!(await dentroDoLimite()).ok) return { ok: false, erro: "limite" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, erro: "entrar" };
  if (!(await tirarDaLista(user.id))) return { ok: false, erro: "falhou" };
  const isAdmin = await quemVotaEhAdmin(user.id);
  const [estado, nomes] = await Promise.all([
    lerEnqueteLiga({ userId: user.id, aparelhoId: null }, isAdmin),
    lerListaQuemQuerJogar(),
  ]);
  return { ok: true, estado, lista: nomes };
}
