import { countUntil } from "@/lib/dota/timeline/instant";
import { heroAt } from "@/lib/dota/timeline/positions";
import type { ReplayPlayer } from "@/lib/dota/timeline/replay";

export type CameraPoint = { x: number; y: number };
export type MinimapCamera = CameraPoint & { zoom: number };

export const MINIMAP_MAX_ZOOM = 4;
export const DEFAULT_MINIMAP_CAMERA: MinimapCamera = { x: 50, y: 50, zoom: 1 };

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** The whole viewport must stay over the square map. All coordinates are 0–100 screen or map units. */
export function constrainCamera(camera: MinimapCamera): MinimapCamera {
  const zoom = clamp(camera.zoom, 1, MINIMAP_MAX_ZOOM);
  const edge = 50 / zoom;
  return { x: clamp(camera.x, edge, 100 - edge), y: clamp(camera.y, edge, 100 - edge), zoom };
}

export function panCamera(camera: MinimapCamera, screenDelta: CameraPoint): MinimapCamera {
  return constrainCamera({ ...camera, x: camera.x - screenDelta.x / camera.zoom, y: camera.y - screenDelta.y / camera.zoom });
}

/** Keeps the map point under the cursor or pinch center fixed, unless this hits the boundary. */
export function zoomCamera(camera: MinimapCamera, requestedZoom: number, from: CameraPoint = { x: 50, y: 50 }, to = from): MinimapCamera {
  const zoom = clamp(requestedZoom, 1, MINIMAP_MAX_ZOOM);
  return constrainCamera({
    x: camera.x + (from.x - 50) / camera.zoom - (to.x - 50) / zoom,
    y: camera.y + (from.y - 50) / camera.zoom - (to.y - 50) / zoom,
    zoom,
  });
}

/** Hold the last recorded camera point while the hero is dead; the hero marker itself is still hidden. */
export function heroCameraPosition(track: ReplayPlayer, t: number): CameraPoint | null {
  const position = heroAt(track, t);
  if (position) return position;
  const last = countUntil(track.t, t) - 1;
  const x = track.x[last], y = track.y[last];
  return x === undefined || y === undefined ? null : { x, y };
}

export function cameraTransform(camera: MinimapCamera): string | undefined {
  if (camera.zoom === 1) return undefined;
  return `translate(${(50 - camera.x) * camera.zoom}%, ${(50 - camera.y) * camera.zoom}%) scale(${camera.zoom})`;
}
