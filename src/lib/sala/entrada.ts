// Entrar, sair, aceitar o convite da mentoria e rotular a faixa publicada.

import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { tempoDeAusencia } from "./ausencia";
import type { CallContext } from "./contexto";
import { capBytesFor } from "./custo";
import { findTrack, getSession, labelTrack } from "./dados-rtc";
import { ensureMember, joinedViaFor, setTurnUsernameIfActive, updateMember, type Db } from "./dados-sala";
import { forgetRoomState } from "./estado";
import { decideLabel } from "./faixas";
import { canPublishVoice, canShareScreen } from "./papeis";
import { generateIceServers, realtimeEnv, revokeTurnCredential } from "./realtime-api";
import { closeUserSessions, revokeTurn } from "./sessoes";
import type { DenyCode, MemberRole, RoomInfo, RoomKind, TrackDenyCode, TrackKind } from "./tipos";

const TURN_MAX_S = 12 * 3600;
const TURN_MIN_S = 3600;

/** O tempo do Ausente (R25) vai com a entrada: a contagem dos 30 minutos roda no navegador. */
type TempoDoAusente = { ausente: boolean; ausenteMs: number; avisoMs: number };

export type EntradaResult =
  | ({ ok: true; iceServers: RTCIceServer[]; papel: MemberRole; tipo: RoomKind; videoMaxKbps: number; podeCompartilharTela: boolean } & TempoDoAusente)
  | { ok: false; code: DenyCode | "sala_indisponivel" };

function tempoDoAusente(room: RoomInfo): TempoDoAusente {
  return { ausente: room.isAfk, ...tempoDeAusencia({ NODE_ENV: process.env.NODE_ENV, SALA_FLAG_KEY: process.env.SALA_FLAG_KEY, SALA_AUSENTE_MS: process.env.SALA_AUSENTE_MS }) };
}

/** Canal de texto e Ausente: sem SFU nem TURN (no Ausente ninguém transmite nem recebe). A linha de membro existe
 *  para o dono poder moderar e para a árvore mostrar quem está ali. */
async function enterWithoutMedia(ctx: CallContext, room: RoomInfo, userId: string, role: MemberRole, videoMaxKbps: number): Promise<EntradaResult> {
  await ensureMember(ctx.db, room.id, userId, role, joinedViaFor(role, room.kind));
  await updateMember(ctx.db, room.id, userId, { last_seen_at: ctx.now.toISOString(), hand_raised_at: null, moved_to: null, moved_at: null });
  forgetRoomState(room.id, userId);
  return { ok: true, iceServers: [], papel: role, tipo: room.kind, videoMaxKbps, podeCompartilharTela: false, ...tempoDoAusente(room) };
}

export async function enterRoom(ctx: CallContext): Promise<EntradaResult> {
  const { room, settings, userId, decision } = ctx;
  if (!decision.ok) return { ok: false, code: decision.code };
  if ((room?.kind === "texto" || room?.isAfk) && settings && userId) return enterWithoutMedia(ctx, room, userId, decision.role, settings.videoMaxKbps);
  const env = realtimeEnv();
  if (!env || !room || !settings || !userId) return { ok: false, code: "sala_indisponivel" };
  const left = Math.floor((new Date(room.closesAt).getTime() - ctx.now.getTime()) / 1000);
  // Uma credencial do TURN por pessoa e sala: a anterior (outra aba, reconexão) cai antes de sair a nova,
  // senão expulsar, banir ou encerrar só revogaria a última. A marca leva a pessoa (abuso na Cloudflare).
  await revokeTurn(ctx.db, env, room.id, userId);
  const turn = await generateIceServers(env, Math.min(TURN_MAX_S, Math.max(TURN_MIN_S, left)), `sala-${room.id}-${userId.slice(0, 8)}`);
  await ensureMember(ctx.db, room.id, userId, decision.role, joinedViaFor(decision.role, room.kind));
  // Na voz livre quem entra fala: a linha antiga da plateia vira falante (o estado comum mostra o papel da linha).
  const livre = room.voiceMode === "livre" && decision.role === "falante" ? { role: "falante" } : {};
  // Entrou: um destino antigo de "mover" deixa de valer.
  await updateMember(ctx.db, room.id, userId, { last_seen_at: ctx.now.toISOString(), hand_raised_at: null, moved_to: null, moved_at: null, ...livre });
  // Expulso ou banido enquanto a credencial era gerada: a expulsão revogou a que estava gravada, e a nova cai aqui.
  if (!(await setTurnUsernameIfActive(ctx.db, room.id, userId, turn.username))) {
    if (turn.username) await revokeTurnCredential(env, turn.username);
    return { ok: false, code: "expulso" };
  }
  forgetRoomState(room.id, userId);
  const share = canShareScreen(decision.role, room.kind, room.voiceMode, room.screenPolicy, settings.partyScreenEnabled);
  const capOk = room.isTest || settings.usageBytes30d < capBytesFor(settings.capGb30d);
  return { ok: true, iceServers: turn.iceServers, papel: decision.role, tipo: room.kind, videoMaxKbps: settings.videoMaxKbps, podeCompartilharTela: share && capOk, ...tempoDoAusente(room) };
}

export async function leaveRoom(ctx: CallContext): Promise<void> {
  if (!ctx.userId || !ctx.room) return;
  await closeUserSessions(ctx.db, realtimeEnv(), { roomId: ctx.room.id, userId: ctx.userId }, "saiu", ctx.now);
  await revokeTurn(ctx.db, realtimeEnv(), ctx.room.id, ctx.userId);
  await updateMember(ctx.db, ctx.room.id, ctx.userId, { last_seen_at: null, hand_raised_at: null, moved_to: null, moved_at: null });
  forgetRoomState(ctx.room.id, ctx.userId);
}

export function hashInvite(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const ConviteBody = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/) });

/** Troca o convite de uso único pelo lugar na mentoria. O primeiro que usa fica; o PPA vê quem é. */
export async function claimInvite(db: Db, roomId: string, userId: string, token: string, now: Date): Promise<"ok" | "invalido" | "usado"> {
  const { data: room } = await db.from("voice_rooms").select("id, kind, status, owner_id, invite_token_hash, invite_used_at").eq("id", roomId).maybeSingle();
  if (!room || room.kind !== "mentoria" || room.status !== "aberta" || !room.invite_token_hash) return "invalido";
  if (room.owner_id === userId) return "ok";
  if (room.invite_token_hash !== hashInvite(token)) return "invalido";
  const { data: taken } = await db
    .from("voice_rooms")
    .update({ invite_used_at: now.toISOString() })
    .eq("id", roomId)
    .eq("invite_token_hash", room.invite_token_hash)
    .is("invite_used_at", null)
    .select("id");
  if (!taken?.length) {
    // Quem já trocou este convite e está na sala (recarregou o link, ou o pedido saiu duas vezes) segue entrando.
    const { data: membro } = await db.from("voice_room_members").select("status").eq("room_id", roomId).eq("user_id", userId).maybeSingle();
    return membro?.status === "ativo" ? "ok" : "usado";
  }
  const { error } = await db.from("voice_room_members").upsert({ room_id: roomId, user_id: userId, role: "membro", joined_via: "convite" }, { onConflict: "room_id,user_id", ignoreDuplicates: true });
  if (error) throw new Error(`gravar o convidado: ${error.message}`);
  return "ok";
}

export const FaixaBody = z.object({
  sessionId: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
  trackName: z.string().min(1).max(128),
  tipo: z.enum(["voz", "tela", "tela_audio"]),
  qualidade: z.enum(["leve", "padrao", "alta", "fluida"]).nullable().default(null),
});

export async function labelOwnTrack(ctx: CallContext, body: z.infer<typeof FaixaBody>): Promise<{ ok: true } | { ok: false; code: TrackDenyCode | DenyCode }> {
  const { room, settings, userId, decision, member } = ctx;
  if (!decision.ok || !room || !settings || !userId) return { ok: false, code: decision.ok ? "sala_inexistente" : decision.code };
  const session = await getSession(ctx.db, body.sessionId);
  if (!session || session.roomId !== room.id || session.userId !== userId || session.closedAt) return { ok: false, code: "faixa_inexistente" };
  const track = await findTrack(ctx.db, body.sessionId, body.trackName);
  if (!track || track.closed) return { ok: false, code: "faixa_inexistente" };
  const rule = decideLabel({
    tipo: body.tipo,
    kind: track.kind as TrackKind,
    canShare: canShareScreen(decision.role, room.kind, room.voiceMode, room.screenPolicy, settings.partyScreenEnabled),
    canVoice: canPublishVoice(decision.role) && !(member?.forceMuted && decision.role !== "dono"),
    quality: body.qualidade,
  });
  if (!rule.ok) return rule;
  await labelTrack(ctx.db, body.sessionId, body.trackName, body.tipo, body.qualidade);
  forgetRoomState(room.id);
  return { ok: true };
}
