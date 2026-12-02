// O formato cru do datafeed oficial do dota2.com (www.dota2.com/datafeed), só com os campos que as dicas usam.

export interface ValorEspecialBruto {
  name: string;
  values_float: number[];
  is_percentage: boolean;
  heading_loc: string;
  bonuses?: { name: string; value: number; operation: number }[];
  values_shard?: number[];
  values_scepter?: number[];
  required_facet?: string;
}

export interface HabilidadeBruta {
  id: number;
  name: string;
  name_loc: string;
  desc_loc: string;
  lore_loc: string;
  scepter_loc?: string;
  shard_loc?: string;
  behavior: string;
  target_team: number;
  target_type: number;
  damage: number;
  immunity: number;
  dispellable: number;
  cooldowns: number[];
  mana_costs: number[];
  cast_ranges?: number[];
  cast_points?: number[];
  channel_times?: number[];
  durations?: number[];
  damages?: number[];
  special_values: ValorEspecialBruto[];
  ability_is_innate?: boolean;
  item_cost?: number;
}

export interface HeroiBruto {
  id: number;
  name: string;
  name_loc: string;
  primary_attr: number;
  complexity: number;
  attack_capability: number;
  role_levels: number[];
  npe_desc_loc?: string;
  abilities: HabilidadeBruta[];
  talents: HabilidadeBruta[];
}

export interface ItemListaBruto {
  id: number;
  name: string;
  name_loc: string;
  neutral_item_tier: number;
  recipes: { items: number[] }[];
}
