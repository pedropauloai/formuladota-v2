import { describe, expect, it } from "vitest";
import { lerKv, valoresDoJogo } from "./kv";

// Trecho real de scripts/npc/heroes/npc_dota_hero_antimage.txt (pak01_dir.vpk), encurtado.
const ANTIMAGE = `"DOTAHeroes"
{
	"npc_dota_hero_antimage"
	{
		"HeroID"		"1"
		"AbilityDefinitions"
		{
			// Ability: Antimage Mana Break
			"antimage_mana_break"
			{
				"AbilityBehavior"				"DOTA_ABILITY_BEHAVIOR_PASSIVE"
				"AbilityValues"
				{
					"percent_damage_per_burn"
					{
						"value"						"65"
						"special_bonus_unique_antimage_mana_break_damage"	"+10"
					}
					"mana_per_hit_pct"
					{
						"value"								"1.8 2.7 3.6 4.5"
						"special_bonus_scepter"				"+1.5"
					}
					"illusion_percentage"		"25"
				}
			}
			"antimage_mana_void"
			{
				"AbilityManaCost"				"100 150 200"
				"AbilityValues"
				{
					"AbilityCooldown"
					{
						"value"								"100 85 70"
						"special_bonus_unique_antimage_2"	"-50"
					}
				}
			}
		}
	}
}`;

// Trecho real de scripts/npc/items.txt: item com recarga e mana fora do AbilityValues.
const ITENS = `"DOTAAbilities"
{
	"Version"		"1"
	"item_black_king_bar"
	{
		"AbilityCooldown"				"95"
		"AbilityManaCost"				"50"
		"AbilityValues"
		{
			"duration"				"9 8 7"
			"spell_reduce"			"60"
		}
	}
}`;

describe("arquivo de dados do jogo (KeyValues da Valve)", () => {
  it("lê blocos aninhados, ignora comentário e guarda a chave em minúscula", () => {
    const raiz = lerKv(ANTIMAGE);
    const heroi = raiz.dotaheroes as Record<string, unknown>;
    expect(Object.keys(heroi)).toEqual(["npc_dota_hero_antimage"]);
  });

  it("junta os valores de cada habilidade de herói com os bônus de Cetro e de talento", () => {
    const valores = valoresDoJogo(lerKv(ANTIMAGE));
    expect(valores.get("antimage_mana_break")?.get("mana_per_hit_pct")).toEqual({
      valores: [1.8, 2.7, 3.6, 4.5],
      bonus: { special_bonus_scepter: { valor: 1.5, operacao: "+" } },
    });
    expect(valores.get("antimage_mana_break")?.get("illusion_percentage")).toEqual({ valores: [25], bonus: {} });
    expect(valores.get("antimage_mana_void")?.get("abilitycooldown")?.bonus).toEqual({ special_bonus_unique_antimage_2: { valor: 50, operacao: "-" } });
    expect(valores.get("antimage_mana_void")?.get("abilitymanacost")?.valores).toEqual([100, 150, 200]);
  });

  it("entende o bônus que define o valor (=) e o que multiplica (x)", () => {
    const kv = `"DOTAAbilities" { "x" { "AbilityValues" { "spine_radius" { "value" "0" "special_bonus_scepter" "=175" } "dano" { "value" "10" "special_bonus_shard" "x2" } } } }`;
    const valores = valoresDoJogo(lerKv(kv)).get("x")!;
    expect(valores.get("spine_radius")?.bonus.special_bonus_scepter).toEqual({ valor: 175, operacao: "=" });
    expect(valores.get("dano")?.bonus.special_bonus_shard).toEqual({ valor: 2, operacao: "x" });
  });

  it("lê a recarga e a mana que o item guarda fora do AbilityValues", () => {
    const valores = valoresDoJogo(lerKv(ITENS));
    expect(valores.get("item_black_king_bar")?.get("abilitycooldown")?.valores).toEqual([95]);
    expect(valores.get("item_black_king_bar")?.get("duration")?.valores).toEqual([9, 8, 7]);
  });
});
