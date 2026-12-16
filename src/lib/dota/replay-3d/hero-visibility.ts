import type { Mesh, Object3D } from "three";

// O GLB do Tinker traz estas malhas auxiliares como peças visíveis: os robôs
// da Marcha, uma cópia da torreta e a hitbox exportada com o corpo.
const TINKER_EXPORT_MESHES = new Set([
  "models/heroes/tinker/mom.vmdl_c.mom_model",
  "models/heroes/tinker/momtest.vmdl_c.momtest_model",
  "models/heroes/tinker/turret.vmdl_c.turret_part",
  "models/heroes/tinker/tinker.vmdl_c.tinker_hitbox",
]);

export function hideReplayHeroExportMeshes(key: string, root: Object3D): void {
  if (key !== "tinker") return;
  root.traverse((object) => {
    // GLTFLoader guarda o caminho original em userData.name. Object3D.name vem
    // sanitizado para os canais de animação; não remova nós da hierarquia.
    const source: unknown = object.userData.name;
    if ((object as Mesh).isMesh && typeof source === "string" &&
        TINKER_EXPORT_MESHES.has(source.replaceAll("\\", "/"))) object.visible = false;
  });
}
