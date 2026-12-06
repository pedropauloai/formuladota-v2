import "server-only";
import { cache } from "react";
import { replay3DAssetsApproved } from "./asset-policy";
import { replay3DEnabled } from "./config";

// O viewer 3D é gratuito e aberto para todo mundo (decisão do Pedro, 05/12/2026): sem login e sem Battle Pass.
// O que continua guardando os assets é a política de assets aprovados (REPLAY_3D_ASSETS_APPROVED=1); o replay
// de cada partida vale quando o .detl dela está no bucket. Nenhum URL de storage nem autorização chega ao
// navegador, então desligar para de liberar novas leituras. Esta checagem guarda o menu e cada pedido de asset.
export const canReadReplay3DAssets = cache(async () => replay3DAssetsApproved());

export async function canWatchReplay3D(matchId: string) {
  return replay3DEnabled(matchId) && await canReadReplay3DAssets();
}
