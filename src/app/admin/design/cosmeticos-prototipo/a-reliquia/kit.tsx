"use client";

// PROTÓTIPO, direção A (Relíquia): cada cosmético é uma peça forjada. A raridade sobe pelo material
// (ferro, bronze, prata, ouro, obsidiana) e só a luz se move sobre o metal.

import { DONO, itemDeAvatar, type ItemAmostra, type ItemId, type Kit, type PropsAvatar, type Raridade } from "../amostra";
import { AroForjado, type Forja } from "./aro";
import { BrasaDaForja, EsmalteRubro, NomeForjado, PlacaGravada, Plaqueta, SeloForjado } from "./pecas";
import styles from "./reliquia.module.css";

const FORJA_DO_ITEM: Partial<Record<ItemId, Forja>> = {
  "anel-comum": { metal: "ferro", largura: 0.075 },
  "anel-imortal": { metal: "obsidiana", largura: 0.12, filete: true, rubro: true, pino: true, brilho: "continuo", brasas: true },
  "moldura-raro": { metal: "bronze", largura: 0.14, gravura: true, rebites: true },
  "moldura-epico": { metal: "prata", largura: 0.13, gravura: true, rubro: true, pino: true, brilho: "passagem" },
};

const FORJA_DA_RARIDADE: Record<Raridade, Forja> = {
  comum: { metal: "ferro", largura: 0.08 },
  raro: { metal: "bronze", largura: 0.13, gravura: true, rebites: true },
  epico: { metal: "prata", largura: 0.12, gravura: true, brilho: "passagem" },
  lendario: { metal: "ouro", largura: 0.12, gravura: true, brilho: "continuo", gemas: "cantos" },
  imortal: { metal: "obsidiana", largura: 0.12, filete: true, brilho: "continuo", gemas: "topo", brasas: true },
};

function Avatar({ jogador, tamanho, item }: PropsAvatar) {
  const usado = item === undefined ? itemDeAvatar(jogador) : item;
  const forja = usado ? FORJA_DO_ITEM[usado.id] ?? null : null;
  return <AroForjado src={jogador.avatar} nome={jogador.nome} tamanho={tamanho} forja={forja} />;
}

function FundoCartao({ jogador, contexto }: { jogador: PropsAvatar["jogador"]; contexto: string }) {
  const fundo = jogador.equip.fundo;
  const alto = contexto === "cartao" ? 300 : 124;
  return (
    <>
      {fundo === "fundo-epico" && <PlacaGravada />}
      {fundo === "fundo-lendario" && <EsmalteRubro celulas={contexto === "cartao" ? 7 : 8} />}
      {jogador.equip.fumaca && <BrasaDaForja quantas={contexto === "cartao" ? 18 : 10} altura={alto} semente={jogador.semente} />}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(11,12,15,0.42)_0%,rgba(11,12,15,0.4)_45%,rgba(11,12,15,0.88)_100%)]" />
    </>
  );
}

function Previa({ item }: { item: ItemAmostra }) {
  if (item.espaco === "anel" || item.espaco === "moldura") return <Avatar jogador={DONO} tamanho={50} contexto="vitrine" item={item} />;
  if (item.espaco === "selo") return <SeloForjado item={item} tamanho={54} />;
  if (item.espaco === "nome") return <span className={`${styles.nomeOuro} font-display text-[1.9rem] font-bold`}>PPA</span>;
  if (item.espaco === "fumaca")
    return (
      <>
        <BrasaDaForja quantas={12} altura={88} semente={9} />
        <span className="relative">
          <AroForjado src={DONO.avatar} nome={DONO.nome} tamanho={40} forja={null} />
        </span>
      </>
    );
  return item.id === "fundo-lendario" ? <EsmalteRubro celulas={4} pino /> : <PlacaGravada />;
}

export const KIT_A: Kit = {
  direcao: "a",
  nome: "Relíquia",
  ideia: "Cada cosmético é uma peça forjada, com metal, gravura e gema, e a luz correndo pela superfície: o luxo quieto de uma joia, nítido até no avatar de 28 px.",
  tecnica: "SVG e CSS, sem WebGL. A gravura (guilhochê) e o esmalte em células saem de código com semente fixa.",
  escala: {
    comum: "Ferro fosco, parado.",
    raro: "Bronze gravado, parado.",
    epico: "Prata gravada; a luz passa a cada 6 s.",
    lendario: "Ouro com gemas; a luz dá a volta.",
    imortal: "Obsidiana com filete de ouro, gema e brasas.",
  },
  passe: "esmalte vermelho entre filetes de ouro e o pino hexagonal do passe preso no alto da peça. Só o passe tem vermelho.",
  naSala: "a moldura vira uma plaqueta de metal atrás do nome, no material da melhor peça; quem tem o passe leva a faixa de esmalte vermelho.",
  webgl: 0,
  medido: { fps: "144", fps3440: "139", fpsLento: "47", ms: "3,9", avatares: 33, data: "02/12/2026" },
  nomes: {
    "anel-comum": "Aro de Ferro",
    "anel-imortal": "Coroa Rubra",
    "moldura-raro": "Moldura Gravada",
    "moldura-epico": "Moldura do Juramento",
    "fumaca-lendario": "Brasa da Forja",
    "selo-raro": "Escudo de Bronze",
    "selo-imortal": "Coroa de Obsidiana",
    "fundo-epico": "Placa Gravada",
    "fundo-lendario": "Esmalte Rubro",
    "nome-lendario": "Letras de Ouro",
  },
  Avatar,
  Nome: NomeForjado,
  Selo: SeloForjado,
  FundoCartao,
  FundoLinha: Plaqueta,
  Previa,
  Escala,
};

function Escala({ raridade }: { raridade: Raridade }) {
  return <AroForjado src={DONO.avatar} nome={raridade} tamanho={34} forja={FORJA_DA_RARIDADE[raridade]} />;
}
