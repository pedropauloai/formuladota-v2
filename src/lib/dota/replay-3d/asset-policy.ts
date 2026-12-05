import { replay3DEnabled } from "./config";

export const REPLAY_3D_BUCKET = "replay-3d-private";

export function replay3DAssetsApproved(permit = process.env.REPLAY_3D_ASSETS_APPROVED, ids = process.env.NEXT_PUBLIC_REPLAY_3D_MATCHES) {
  return permit === "1" && (ids ?? "").split(",").some((id) => replay3DEnabled(id.trim(), ids));
}

export function replayAssetType(parts: readonly string[], ids?: string): string | null {
  if (parts.length > 7 || !parts.every((part) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(part) && !part.includes(".."))) return null;
  const key = parts.join("/");
  const time = /^timelines\/([1-9]\d{5,14})\.(?:core|creeps)\.detl$/.exec(key);
  if (time?.[1] && replay3DEnabled(time[1], ids)) return "application/octet-stream";
  if (/^data\/(models(?:-v[23])?|cast-slots|unit-models)\.json$/.test(key) || key === "maps/7.42/world.json" || key === "maps/7.42a-v2/r4/3d/index.json") return "application/json";
  if (/^models\/v[123]\/[a-zA-Z0-9_]+\.glbz$/.test(key) || /^maps\/7\.42a-v2\/r4\/3d\/(height\.bin\.gz|tiles\/[a-zA-Z0-9_-]+\.glbz)$/.test(key)) return "application/octet-stream";
  if (key === "maps/7.42/map.webp" || /^maps\/7\.42a-v2\/(hd4096|t\/\d{1,2}_\d{1,2}|r4\/3d\/tex\/[a-z0-9_]+)\.webp$/.test(key)) return "image/webp";
  return null;
}
