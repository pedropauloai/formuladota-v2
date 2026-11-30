// O endereço de uma sala (/sala/[id], migration 207): o nome do canal ("party-1") ou o código dela (UUID),
// que continua valendo e leva ao nome. Quem entra não depende do link: a página confere as regras da sala.

import "server-only";
import { z } from "zod";
import type { Db } from "./dados-sala";
import { canaisDeTeste } from "./flag-chave";

const Codigo = z.string().uuid();
/** Como o banco faz o endereço (voice_room_slug_base): minúsculo, número e hífen, até 40 letras e o número. */
const Nome = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);

export interface EnderecoDaSala {
  id: string;
  slug: string;
}

async function porCodigo(db: Db, codigo: string): Promise<EnderecoDaSala | null> {
  const { data, error } = await db.from("voice_rooms").select("id, slug").eq("id", codigo).maybeSingle();
  if (error) throw new Error(`ler a sala pelo código: ${error.message}`);
  return data;
}

/** Pelo nome, no ambiente do servidor (o local do e2e lê os canais de teste); a sala aberta vem antes. */
async function porNome(db: Db, nome: string): Promise<EnderecoDaSala | null> {
  const teste = canaisDeTeste({ NODE_ENV: process.env.NODE_ENV, SALA_FLAG_KEY: process.env.SALA_FLAG_KEY });
  const { data, error } = await db
    .from("voice_rooms")
    .select("id, slug")
    .eq("slug", nome)
    .eq("is_test", teste)
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`ler a sala pelo nome: ${error.message}`);
  return data;
}

/** A sala do endereço, ou null quando ele não é de sala nenhuma. */
export async function salaDoEndereco(db: Db, endereco: string): Promise<EnderecoDaSala | null> {
  if (Codigo.safeParse(endereco).success) {
    const sala = await porCodigo(db, endereco);
    if (sala) return sala;
  }
  return Nome.safeParse(endereco).success ? porNome(db, endereco) : null;
}
