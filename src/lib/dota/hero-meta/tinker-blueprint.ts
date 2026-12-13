import type { TalentRecommendation } from "./suggested-talents";

// Guia editorial do Tinker Mid, não uma agregação do histórico. Revisar a
// cada patch: IDs e ordem não devem vazar para outra função ou versão.
const LASER=5150, MARCH=5152, TURRETS=1744, REARM=5153, ATTRIBUTES=730;
const blueprint = {
  start: [16,16,16,42,44,237],
  first: 41,
  core: [259,1],
  midgame: [108,273,609],
  situations: [
    { items:[116], pt:"Imunidade a efeitos", en:"Debuff immunity" },
    { items:[232], pt:"Alcance para jogar de longe", en:"Longer cast range" },
    { items:[102], pt:"Reposicionamento para você ou um aliado", en:"Reposition yourself or an ally" },
    { items:[123], pt:"Bloquear uma magia direcionada", en:"Block a targeted spell" },
    { items:[104,204], pt:"Dano rápido; evolua o Dagon se estiver conseguindo abates", en:"Burst damage; upgrade Dagon while it keeps securing kills" },
    { items:[100,610], pt:"Ciclone e fuga no fim do jogo", en:"Cyclone and late-game escape" },
    { items:[96], pt:"Hex para travar um alvo-chave", en:"Hex a priority target" },
    { items:[604], pt:"Blink Arcana para mobilidade no fim do jogo", en:"Arcane Blink for late-game mobility" },
    { items:[1955], pt:"Caduceu para reforçar a cura do time", en:"Caduceus for more team healing" },
    { items:[34,36], pt:"Contra rota que lança muita magia", en:"Against a lane that casts often" },
  ],
  skills: [
    LASER, TURRETS, MARCH, MARCH, MARCH, REARM, MARCH, LASER, LASER, LASER,
    TURRETS, REARM, TURRETS, TURRETS, ATTRIBUTES, ATTRIBUTES, ATTRIBUTES, REARM,
    ATTRIBUTES, ATTRIBUTES, ATTRIBUTES, ATTRIBUTES,
  ],
  // Skill points and talent points use separate tracks. At 20, turret damage
  // is the default for fights; Keen is still visible as the mobility option.
  talents: [
    { tier:10,id:1675,source:"guide" },{ tier:15,id:6152,source:"guide" },
    { tier:20,id:1796,source:"guide" },{ tier:25,id:1797,source:"guide" },
  ] satisfies TalentRecommendation[],
  reference: "https://dota2protracker.com/m/hero/tinker",
} as const;

export function tinkerBlueprint(heroId:number, position:number, patch:string) {
  return heroId===34 && position===2 && /^7\.42a$/i.test(patch.trim()) ? blueprint : null;
}
