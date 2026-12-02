"use client";

// PROTÓTIPO, direção C (Terreno): "o Dota é o terreno". Cada cosmético é um mapa gerado da semente do item:
// curvas de nível, cume e rota. A raridade sobe pela densidade e pela luz; o Battlepass é a rota vermelha.

import { DONO, itemDeAvatar, type Contexto, type ItemAmostra, type ItemId, type Jogador, type Kit, type PropsAvatar, type Raridade } from "../amostra";
import { AneisDeNivel, SeloCume, type Curvas } from "./aneis";
import { FaixaDeTerreno, MAPA_DO_FUNDO, MapaTopografico, NeblinaDeCurvas, NomeDeCume } from "./mapa";

const CURVAS_DO_ITEM: Partial<Record<ItemId, Curvas>> = {
  "anel-comum": { cor: "#c9cdd4", quantas: 1, folga: 0.22, semente: 5, agito: 0.45 },
  "anel-imortal": { cor: "#e3cf9e", quantas: 6, flui: 1, brilho: true, tinta: true, rota: true, luz: true, folga: 0.38, semente: 7 },
  "moldura-raro": { cor: "#2ddc83", quantas: 3, folga: 0.3, semente: 11 },
  "moldura-epico": { cor: "#e3cf9e", quantas: 5, flui: 1, rota: true, folga: 0.34, semente: 13 },
};

const CURVAS_DA_RARIDADE: Record<Raridade, Curvas> = {
  comum: { cor: "#c9cdd4", quantas: 1, folga: 0.22, semente: 5, agito: 0.45 },
  raro: { cor: "#2ddc83", quantas: 3, folga: 0.3, semente: 11 },
  epico: { cor: "#e3cf9e", quantas: 5, flui: 1, folga: 0.34, semente: 13 },
  lendario: { cor: "#e3cf9e", quantas: 6, flui: 2, brilho: true, folga: 0.36, semente: 17 },
  imortal: { cor: "#f0e6cf", quantas: 7, flui: 2, brilho: true, tinta: true, luz: true, folga: 0.38, semente: 19 },
};

function Avatar({ jogador, tamanho, item }: PropsAvatar) {
  const usado = item === undefined ? itemDeAvatar(jogador) : item;
  const curvas = usado ? CURVAS_DO_ITEM[usado.id] ?? null : null;
  return <AneisDeNivel src={jogador.avatar} nome={jogador.nome} tamanho={tamanho} curvas={curvas} />;
}

function Selo({ item, tamanho }: { item: ItemAmostra; tamanho: number }) {
  return <SeloCume raridade={item.raridade === "imortal" ? "imortal" : "raro"} tamanho={tamanho} />;
}

function FundoCartao({ jogador, contexto }: { jogador: Jogador; contexto: Contexto }) {
  const fundo = jogador.equip.fundo ? MAPA_DO_FUNDO[jogador.equip.fundo as keyof typeof MAPA_DO_FUNDO] : null;
  const w = contexto === "cartao" ? 340 : 300;
  const h = contexto === "cartao" ? 300 : 124;
  return (
    <>
      {fundo && <MapaTopografico w={w} h={h} {...fundo} curvas={contexto === "cartao" ? fundo.curvas : Math.round(fundo.curvas * 0.6)} />}
      {jogador.equip.fumaca && <NeblinaDeCurvas semente={jogador.semente + 50} />}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(11,12,15,0.1)_0%,rgba(11,12,15,0.3)_45%,rgba(11,12,15,0.86)_100%)]" />
    </>
  );
}

function Previa({ item }: { item: ItemAmostra }) {
  if (item.espaco === "anel" || item.espaco === "moldura") return <Avatar jogador={DONO} tamanho={48} contexto="vitrine" item={item} />;
  if (item.espaco === "selo") return <Selo item={item} tamanho={56} />;
  if (item.espaco === "nome") return <NomeDeCume jogador={DONO} className="font-display text-[1.9rem] font-bold" />;
  if (item.espaco === "fumaca")
    return (
      <>
        <NeblinaDeCurvas semente={71} />
        <span className="relative">
          <AneisDeNivel src={DONO.avatar} nome={DONO.nome} tamanho={40} curvas={null} />
        </span>
      </>
    );
  const fundo = MAPA_DO_FUNDO[item.id as keyof typeof MAPA_DO_FUNDO];
  return <MapaTopografico w={124} h={88} {...fundo} curvas={Math.round(fundo.curvas * 0.55)} traco={0.7} />;
}

function Escala({ raridade }: { raridade: Raridade }) {
  return <AneisDeNivel src={DONO.avatar} nome={raridade} tamanho={32} curvas={CURVAS_DA_RARIDADE[raridade]} />;
}

export const KIT_C: Kit = {
  direcao: "c",
  nome: "Terreno",
  ideia: "O Dota é o terreno: cada cosmético é um mapa gerado da semente do item, com curvas de nível, cume e rota, e o fundo do perfil vira a placa do jogador na sala.",
  tecnica: "SVG gerado por código (relevo por ruído e curvas por marching squares) e canvas 2D só no sombreado. Sem WebGL.",
  escala: {
    comum: "Uma curva prata, parada.",
    raro: "Três curvas verdes, paradas.",
    epico: "Cinco curvas de ouro; a luz corre numa.",
    lendario: "Curvas com brilho; luz em duas.",
    imortal: "Relevo pintado e a luz girando em volta.",
  },
  passe: "a rota vermelha com marcos em losango e um ponto de luz que viaja por ela. Só o passe tem linha vermelha.",
  naSala: "o fundo do perfil vira uma faixa de terreno atrás do nome (como uma placa de nome); quem tem o passe leva a rota vermelha atravessando a faixa.",
  webgl: 0,
  medido: { fps: "120", fps3440: "101", fpsLento: "39", ms: "4,1", avatares: 33, data: "02/12/2026" },
  nomes: {
    "anel-comum": "Curva Única",
    "anel-imortal": "Rota do Passe",
    "moldura-raro": "Relevo Verde",
    "moldura-epico": "Marco Rubro",
    "fumaca-lendario": "Neblina de Curvas",
    "selo-raro": "Cume Verde",
    "selo-imortal": "Cume de Ouro",
    "fundo-epico": "Planalto",
    "fundo-lendario": "Travessia Rubra",
    "nome-lendario": "Nome de Cume",
  },
  Avatar,
  Nome: NomeDeCume,
  Selo,
  FundoCartao,
  FundoLinha: FaixaDeTerreno,
  Previa,
  Escala,
};
