// O pacote de replay agrupa acessórios de habilidades no mesmo arquivo do herói.
// A ficha reutiliza o asset, não a cena inteira do replay.
const tinkerParts=/tinker_hitbox$|mom_model$|momtest_model$|turret_part$/i;
export const isTinkerSceneProp=(name:string)=>tinkerParts.test(name);
export const showHeroStage=(heroId:number,approved:boolean)=>approved&&heroId===34;
