// Os arquivos de idioma do próprio Dota (resource/localization/*_<idioma>.txt, dentro do pak01_dir.vpk): de lá
// saem os rótulos que o datafeed não traz resolvidos, como "$str" virando "de Força", o nome das funções e o
// cabeçalho da dica de habilidade ("HABILIDADE:", "TIPO DE DANO:").

import type { AtributoHeroi } from "./tipos";

// "chave"   "valor"   // comentário. A Valve escapa aspas e quebras dentro do valor.
const LINHA = /^\s*"((?:[^"\\]|\\.)*)"\s+"((?:[^"\\]|\\.)*)"/;

function desescapar(texto: string): string {
  return texto.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c));
}

/** Junta um ou mais arquivos de idioma num mapa só; a chave fica em minúscula, como a Valve procura. */
export function lerLocalizacao(...textos: string[]): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const texto of textos) {
    for (const linha of texto.replace(/^﻿/, "").split(/\r?\n/)) {
      const achado = LINHA.exec(linha);
      if (achado) mapa.set(achado[1]!.toLowerCase(), desescapar(achado[2]!));
    }
  }
  return mapa;
}

// A ordem do role_levels do datafeed: Carry, Support, Nuker, Disabler, Jungler, Durable, Escape, Pusher, Initiator.
const FUNCOES = ["Carry", "Support", "Nuker", "Disabler", "Jungler", "Durable", "Escape", "Pusher", "Initiator"] as const;

export interface RotulosValve {
  /** "$str" sem o cifrão: "str" → "de Força". */
  variaveis: Map<string, string>;
  funcoes: string[];
  atributos: Record<AtributoHeroi, string>;
  ataque: { corpo: string; distancia: string };
  habilidade: {
    titulo: string;
    passiva: string;
    semAlvo: string;
    unidade: string;
    ponto: string;
    unidadeOuPonto: string;
    vetorUnidade: string;
    vetorPonto: string;
    canalizada: string;
    automatica: string;
    aura: string;
    alternada: string;
  };
  afeta: { titulo: string } & Record<string, string>;
  dano: { titulo: string; fisico: string; magico: string; puro: string; remocao: string };
  imunidade: { titulo: string; sim: string; nao: string; aliadosSim: string };
  dissipavel: { titulo: string; poderosas: string; basicas: string; nada: string };
  /** O que a própria dica escreve em volta do texto (rótulo do ícone de recarga, título do Cetro). */
  interface: RotulosInterface;
  /** "Item neutro — Classe {d:neutral_item_tier_number}". */
  neutro: string;
}

export interface RotulosInterface {
  ouro: string;
  recarga: string;
  mana: string;
  receita: string;
  cetro: string;
  fragmento: string;
  inata: string;
  talento: string;
  complexidade: string;
}

// "CUSTO DE MANA:" de uma habilidade qualquer vira o rótulo do ícone de mana: "Custo de mana".
const comoRotulo = (texto: string) => {
  const limpo = texto.replace(/:\s*$/, "").trim().toLocaleLowerCase();
  return limpo.charAt(0).toLocaleUpperCase() + limpo.slice(1);
};

// Os rótulos de "AFETA:" que a dica usa, pela chave do arquivo de idioma.
export const CHAVES_AFETA = [
  "Enemy", "EnemyCreeps", "EnemyHero", "EnemyUnits", "EnemyHeroesAndBuildings", "EnemyUnitsAndBuildings", "TreesAndEnemyUnits",
  "Allies", "AlliedCreeps", "AlliedHeroes", "AlliedUnits", "AlliedHeroesAndBuildings", "AlliedUnitsAndBuildings", "Trees", "Units",
] as const;

/** Os rótulos de um idioma. Falta de chave derruba o gerador: rótulo inventado não entra na dica. */
export function rotulosValve(mapa: Map<string, string>): RotulosValve {
  const faltando: string[] = [];
  const ler = (chave: string, reserva?: string): string => {
    const valor = mapa.get(chave.toLowerCase()) ?? (reserva ? mapa.get(reserva.toLowerCase()) : undefined);
    if (valor === undefined) faltando.push(chave);
    return valor ?? "";
  };
  const variaveis = new Map<string, string>();
  for (const [chave, valor] of mapa) {
    if (chave.startsWith("dota_ability_variable_")) variaveis.set(chave.slice("dota_ability_variable_".length), valor);
  }
  const tip = (sufixo: string) => ler(`DOTA_ToolTip_${sufixo}`);
  const rotulos: RotulosValve = {
    variaveis,
    funcoes: FUNCOES.map((f) => ler(`DOTA_HeroRole_${f}`)),
    atributos: {
      str: ler("DOTA_HeroSelectorCategory_PrimaryAttribute_Strength"),
      agi: ler("DOTA_HeroSelectorCategory_PrimaryAttribute_Agility"),
      int: ler("DOTA_HeroSelectorCategory_PrimaryAttribute_Intelligence"),
      // A categoria do seletor vem no plural ("Universais"); o singular oficial é o do token de evento.
      uni: ler("DOTA_Crownfall_Token_Universal", "DOTA_HeroSelectorCategory_PrimaryAttribute_All"),
    },
    ataque: { corpo: ler("DOTA_AttackCapability_Melee"), distancia: ler("DOTA_AttackCapability_Ranged") },
    habilidade: {
      titulo: tip("Ability"),
      passiva: tip("Ability_Passive"),
      semAlvo: tip("Ability_NoTarget"),
      unidade: tip("Ability_Target"),
      ponto: tip("Ability_Point"),
      unidadeOuPonto: tip("Ability_UnitOrPoint_Target"),
      vetorUnidade: tip("Ability_Vector_Unit"),
      vetorPonto: tip("Ability_Vector_Point"),
      canalizada: tip("Ability_Channeled"),
      automatica: tip("Ability_AutoCast"),
      aura: tip("Ability_Aura"),
      alternada: tip("Ability_Toggle"),
    },
    afeta: {
      titulo: tip("Targeting"),
      ...Object.fromEntries(CHAVES_AFETA.map((c) => [c, tip(`Targeting_${c}`)])),
      Heroes: ler("DOTA_Tooltip_Targeting_All_Heroes"),
    },
    dano: { titulo: tip("Damage"), fisico: tip("Damage_Physical"), magico: tip("Damage_Magical"), puro: tip("Damage_Pure"), remocao: tip("Damage_HP_Removal") },
    imunidade: {
      titulo: tip("PiercesSpellImmunity"),
      sim: tip("PiercesSpellImmunity_Yes"),
      nao: tip("PiercesSpellImmunity_No"),
      aliadosSim: tip("PiercesSpellImmunity_AlliesYesEnemiesNo"),
    },
    dissipavel: {
      titulo: tip("Dispellable"),
      poderosas: tip("Dispellable_Yes_Strong"),
      basicas: tip("Dispellable_Yes_Soft"),
      nada: tip("Dispellable_No"),
    },
    interface: {
      ouro: ler("DOTA_GOLD"),
      recarga: ler("DOTA_Glossary_Cooldown"),
      // Não há rótulo solto de custo de mana: este é o de uma habilidade, "CUSTO DE MANA:".
      mana: comoRotulo(ler("DOTA_Tooltip_ability_storm_spirit_overload_shard_manacost")),
      receita: ler("DOTA_Shop_Recipe"),
      cetro: ler("DOTA_AbilityTooltip_Aghs_Scepter"),
      fragmento: ler("DOTA_AbilityTooltip_Aghs_Shard"),
      inata: ler("DOTA_InnateAbilityTag"),
      talento: ler("dota_page_match_details_legend_tt_tooltip"),
      complexidade: ler("DOTA_HeroComplexity"),
    },
    neutro: ler("DOTA_NeutralItemTier"),
  };
  if (faltando.length) throw new Error(`rótulos que faltam no arquivo de idioma do jogo: ${faltando.join(", ")}`);
  return rotulos;
}
