"use client";

// PROTÓTIPO, direção B (Essência): cada cosmético é energia viva desenhada por shader. A raridade sobe pelo
// movimento (parado, pulso, corrente, faíscas, chama) e tudo passa por um motor WebGL só por tela.

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { DONO, itemDeAvatar, type Contexto, type ItemAmostra, type ItemId, type Jogador, type Kit, type PropsAvatar, type Raridade } from "../amostra";
import { Foto } from "../foto";
import { registrar, type Efeito } from "./motor";
import { TIPO } from "./shaders";
import styles from "./essencia.module.css";

/** Canvas 2D que o motor da tela pinta; o efeito vira chave estável para não re-registrar a cada render. */
export function Energia({ efeito, className, style }: { efeito: Efeito; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chave = JSON.stringify(efeito);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    return registrar(c, JSON.parse(chave) as Efeito);
  }, [chave]);
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute block", className)} style={style} />;
}

const RUBRO: Omit<Efeito, "tipo"> = { c1: "#ff3b2e", c2: "#7a0a0a", c3: "#ffc864", duplo: true };

const EFEITO_DO_ITEM: Partial<Record<ItemId, Efeito>> = {
  "anel-imortal": { tipo: TIPO.anel, estilo: 3, ...RUBRO, intensidade: 1.05, semente: 3 },
  "moldura-raro": { tipo: TIPO.cantos, estilo: 0, c1: "#19e07f", c2: "#00572d", c3: "#b9ffd9", semente: 5 },
  "moldura-epico": { tipo: TIPO.cantos, estilo: 1, ...RUBRO, semente: 8 },
};

const EFEITO_DA_RARIDADE: Record<Raridade, Efeito | null> = {
  comum: null,
  raro: { tipo: TIPO.anel, estilo: 0, c1: "#19e07f", c2: "#00572d", semente: 2 },
  epico: { tipo: TIPO.anel, estilo: 1, c1: "#2ad4ff", c2: "#0a3a66", semente: 4 },
  lendario: { tipo: TIPO.anel, estilo: 2, c1: "#ffcf5a", c2: "#8a5a10", c3: "#fff0c0", semente: 6 },
  imortal: { tipo: TIPO.anel, estilo: 3, c1: "#c9b6ff", c2: "#3a1a7a", c3: "#ffffff", semente: 9 },
};

/** Foto com a energia por cima: o canvas passa da foto para a luz transbordar. */
function Aura({ src, nome, S, efeito, fio }: { src: string; nome: string; S: number; efeito: Efeito | null; fio: boolean }) {
  const M = Math.round(S * 0.5);
  const borda = fio ? "0 0 0 1px #f0e6cf, 0 0 6px 1px rgba(240,230,207,0.4)" : efeito ? `0 0 0 1px ${efeito.c1}b0` : undefined;
  return (
    <span data-avatar className="relative block shrink-0" style={{ width: S, height: S }}>
      <Foto src={src} nome={nome} tamanho={S} style={{ borderRadius: 3, boxShadow: borda }} />
      {efeito && <Energia efeito={{ ...efeito, margem: M, raio: 3 }} style={{ left: -M, top: -M, width: S + 2 * M, height: S + 2 * M }} />}
    </span>
  );
}

function Avatar({ jogador, tamanho, item }: PropsAvatar) {
  const usado = item === undefined ? itemDeAvatar(jogador) : item;
  const efeito = usado ? EFEITO_DO_ITEM[usado.id] ?? null : null;
  return <Aura src={jogador.avatar} nome={jogador.nome} S={tamanho} efeito={efeito} fio={usado?.id === "anel-comum"} />;
}

function Selo({ item, tamanho: T }: { item: ItemAmostra; tamanho: number }) {
  if (item.raridade !== "imortal") return <span data-selo className={styles.nucleo} style={{ width: T, height: T }} />;
  return (
    <span data-selo className="relative block shrink-0" style={{ width: T, height: T }}>
      <Energia efeito={{ tipo: TIPO.nucleo, c1: "#e8f6ff", c2: "#6a3cff", c3: "#c9b6ff", semente: 2 }} style={{ inset: 0, width: T, height: T }} />
    </span>
  );
}

function Nome({ jogador, className }: { jogador: Jogador; className?: string }) {
  return <span className={cn(className, jogador.equip.nome && styles.nomeSolar)}>{jogador.nome}</span>;
}

const FUNDOS: Partial<Record<ItemId, Efeito>> = {
  "fundo-epico": { tipo: TIPO.aurora, c1: "#19e0a0", c2: "#2ad4ff", semente: 3 },
  "fundo-lendario": { tipo: TIPO.nebulosa, c1: "#ff3b2e", c2: "#7a0a0a", c3: "#ffc864", semente: 5 },
};
const FUMACA: Efeito = { tipo: TIPO.fumaca, c1: "#ff8a2a", c2: "#ffd88a", semente: 7 };

function FundoCartao({ jogador, contexto }: { jogador: Jogador; contexto: Contexto }) {
  const fundo = jogador.equip.fundo ? FUNDOS[jogador.equip.fundo] : null;
  return (
    <>
      {fundo && <Energia efeito={fundo} className="inset-0 size-full" />}
      {jogador.equip.fumaca && <Energia efeito={{ ...FUMACA, intensidade: contexto === "cartao" ? 0.95 : 0.8 }} className="inset-x-0 bottom-0 h-3/4 w-full" />}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(11,12,15,0.05)_0%,rgba(11,12,15,0.3)_45%,rgba(11,12,15,0.86)_100%)]" />
    </>
  );
}

const ORIGEM: Partial<Record<Contexto, number>> = { sala: 44, placar: 96, amigos: 26 };

/** Luz no lugar: a energia do anel ou da moldura (ou a fumaça) sai da foto e corre pela linha. */
function LuzNaLinha({ jogador, contexto }: { jogador: Jogador; contexto: Contexto }) {
  const item = itemDeAvatar(jogador);
  const base = item ? EFEITO_DO_ITEM[item.id] : jogador.equip.fumaca ? { ...FUMACA, c1: "#ff9a3c", c2: "#5a2206" } : null;
  if (!base) return null;
  return <Energia efeito={{ tipo: TIPO.linha, c1: base.c1, c2: base.c2, c3: base.c3, duplo: base.duplo, intensidade: contexto === "amigos" ? 0.45 : 0.8, semente: jogador.semente, origem: ORIGEM[contexto] ?? 30 }} className="inset-0 size-full" />;
}

function Previa({ item }: { item: ItemAmostra }) {
  if (item.espaco === "anel" || item.espaco === "moldura") return <Avatar jogador={DONO} tamanho={46} contexto="vitrine" item={item} />;
  if (item.espaco === "selo") return <Selo item={item} tamanho={54} />;
  if (item.espaco === "nome") return <span className={`${styles.nomeSolar} font-display text-[1.9rem] font-bold`}>PPA</span>;
  if (item.espaco === "fumaca")
    return (
      <>
        <Energia efeito={{ ...FUMACA, intensidade: 1.1 }} className="inset-0 size-full" />
        <span className="relative">
          <Aura src={DONO.avatar} nome={DONO.nome} S={40} efeito={null} fio={false} />
        </span>
      </>
    );
  return <Energia efeito={FUNDOS[item.id]!} className="inset-0 size-full" />;
}

function Escala({ raridade }: { raridade: Raridade }) {
  return <Aura src={DONO.avatar} nome={raridade} S={30} efeito={EFEITO_DA_RARIDADE[raridade]} fio={raridade === "comum"} />;
}

export const KIT_B: Kit = {
  direcao: "b",
  nome: "Essência",
  ideia: "Cada cosmético é energia viva (fogo, raio, aurora) desenhada por shader, que transborda da foto e acende o lugar do jogador na sala.",
  tecnica: "Um motor WebGL só por tela: desenha todos os efeitos visíveis num atlas e copia cada pedaço para o seu lugar. Pontilhado contra faixas no degradê escuro.",
  escala: {
    comum: "Fio de luz parado.",
    raro: "A luz respira.",
    epico: "Corrente que dá a volta.",
    lendario: "Corrente com faíscas.",
    imortal: "Chama que transborda.",
  },
  passe: "fogo vermelho com duas correntes em sentidos opostos, uma vermelha e outra dourada. Só o passe tem o vermelho da marca.",
  naSala: "a energia sai da foto e corre pela linha do jogador, na cor do item; a do passe corre em duas cores.",
  webgl: 1,
  medido: { fps: "142", fps3440: "144", fpsLento: "110", ms: "2,0", avatares: 33, data: "02/12/2026" },
  nomes: {
    "anel-comum": "Fio de Luz",
    "anel-imortal": "Chama Rubra",
    "moldura-raro": "Cantos Esmeralda",
    "moldura-epico": "Cantos Rubros",
    "fumaca-lendario": "Névoa Solar",
    "selo-raro": "Núcleo Verde",
    "selo-imortal": "Núcleo Branco",
    "fundo-epico": "Aurora",
    "fundo-lendario": "Céu Rubro",
    "nome-lendario": "Nome Solar",
  },
  Avatar,
  Nome,
  Selo,
  FundoCartao,
  FundoLinha: LuzNaLinha,
  Previa,
  Escala,
};
