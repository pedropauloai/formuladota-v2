import { Bone, Group, Mesh, Skeleton, SkinnedMesh } from "three";
import { describe, expect, it } from "vitest";
import { hideReplayHeroExportMeshes } from "./hero-visibility";

const extras = [
  "models\\heroes\\tinker\\mom.vmdl_c.mom_model",
  "models/heroes/tinker/momtest.vmdl_c.momtest_model",
  "models/heroes/tinker/turret.vmdl_c.turret_part",
  "models/heroes/tinker/tinker.vmdl_c.tinker_hitbox",
] as const;

function meshWithSource<T extends Mesh>(source: string, mesh: T): T {
  mesh.name = "nome_sanitizado_pelo_three";
  mesh.userData.name = source;
  return mesh;
}

describe("modelos de heróis do replay 3D", () => {
  it("oculta só os objetos extras renderizáveis exportados junto do Tinker", () => {
    const model = new Group();
    const mom = meshWithSource(extras[0], new SkinnedMesh());
    const other = extras.slice(1).map((name) => meshWithSource(name, new SkinnedMesh()));
    const shoulders = meshWithSource("models\\heroes\\tinker\\tinker_shoulders.vmdl_c.tinker_shoulders", new Mesh());
    const body = meshWithSource("models/heroes/tinker/tinker.vmdl_c.tinker_upper_body", new Mesh());
    const bone = new Bone();
    const skeleton = new Skeleton([bone]);
    model.add(bone, mom, ...other, shoulders, body);
    mom.bind(skeleton);
    const geometry = mom.geometry;

    hideReplayHeroExportMeshes("tinker", model);

    expect([mom, ...other].every((mesh) => !mesh.visible)).toBe(true);
    expect([shoulders, body, bone].every((part) => part.visible)).toBe(true);
    expect(model.children).toEqual([bone, mom, ...other, shoulders, body]);
    expect(mom.skeleton).toBe(skeleton);
    expect(mom.geometry).toBe(geometry);
  });

  it.each(["luna", "roshan", "tinker_march_of_the_machines", "mom"])(
    "não altera outro ator mesmo se receber o mesmo nome de malha (%s)",
    (key) => {
      const model = new Group();
      const mesh = meshWithSource(extras[0], new Mesh());
      model.add(mesh);
      hideReplayHeroExportMeshes(key, model);
      expect(mesh.visible).toBe(true);
    },
  );

  it("não aplica filtro por trecho do nome nem oculta ossos ou grupos", () => {
    const model = new Group();
    const group = new Group();
    group.userData.name = extras[1];
    const bone = new Bone();
    bone.userData.name = extras[3];
    const similar = meshWithSource(extras[1] + "_variant", new Mesh());
    const renderable = new Mesh();
    renderable.name = extras[0];
    group.add(similar, renderable, bone);
    model.add(group);

    hideReplayHeroExportMeshes("tinker", model);

    expect([group, bone, similar, renderable].every((object) => object.visible)).toBe(true);
  });
});
