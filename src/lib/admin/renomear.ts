// O admin corrige o nick de alguém, pelo painel de usuários ou pelo botão direito na sala de voz (pedido
// do PPA de 01/12/2026: "muitos usuários entram com os nicks errados"). Marca o nick como definido, como
// a escolha de uma vez do jogador, e grava quem trocou.

import "server-only";
import type { createServiceClient } from "@/lib/supabase/service";
import { gravarAuditoria } from "./auditoria";

type Servico = ReturnType<typeof createServiceClient>;

export const NICK_MIN = 2;
export const NICK_MAX = 32;

export type Renomeio = { ok: true; nome: string } | { ok: false; erro: string };

export async function renomearJogador(service: Servico, adminId: string, userId: string, nome: string, motivo: string): Promise<Renomeio> {
  const nick = nome.trim();
  if (nick.length < NICK_MIN || nick.length > NICK_MAX) {
    return { ok: false, erro: `Nome precisa ter entre ${NICK_MIN} e ${NICK_MAX} caracteres.` };
  }
  const { data: antes } = await service.from("profiles").select("username").eq("id", userId).maybeSingle();
  if (!antes) return { ok: false, erro: "Jogador não encontrado." };
  const { error } = await service.from("profiles").update({ username: nick, official_nick_set: true }).eq("id", userId);
  if (error) return { ok: false, erro: "Erro ao atualizar o nome: " + error.message };
  await gravarAuditoria(service, {
    actorId: adminId, targetUserId: userId, action: "admin_edit_username", reason: motivo,
    payloadBefore: { username: antes.username ?? null }, payloadAfter: { username: nick },
  });
  return { ok: true, nome: nick };
}
