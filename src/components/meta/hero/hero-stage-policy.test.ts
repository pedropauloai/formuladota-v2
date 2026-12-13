import { expect,it } from "vitest";
import { isTinkerSceneProp,showHeroStage } from "./hero-stage-policy";

it("só habilita a ficha piloto quando o Tinker e os assets já aprovados estão presentes",()=>{
  expect(showHeroStage(34,true)).toBe(true);
  expect(showHeroStage(34,false)).toBe(false);
  expect(showHeroStage(57,true)).toBe(false);
});

it("retira proxies e peças de habilidade, sem ocultar equipamentos do herói",()=>{
  for(const name of ["tinkerupper.tinker_hitbox","mom.vmdl_cmom_model","momtest.vmdl_cmomtest_model","turret.vmdl_cturret_part"])
    expect(isTinkerSceneProp(name),name).toBe(true);
  for(const name of ["tinker_body_head","tinker_helmet","tinker_cape","tinker_right_arm","tinker_shoulders"])
    expect(isTinkerSceneProp(name),name).toBe(false);
});
