// Peças comuns das caixinhas: o cabeçalho com o ícone, a moeda do custo, a recarga e a mana do jogo, a seção com
// fio em cima e o esqueleto enquanto a dica chega. Imagens da CDN da Valve, as mesmas que o site já usa.

/* eslint-disable @next/next/no-img-element -- ícone pequeno da CDN da Valve dentro da caixinha, sem otimização. */

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const CDN = "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react";

export const imagemItem = (chave: string) => `${CDN}/items/${chave}.png`;
export const imagemHabilidade = (chave: string) => `${CDN}/abilities/${chave}.png`;
export const imagemHeroi = (slug: string) => `${CDN}/heroes/${slug}.png`;
const ICONE_RECARGA = `${CDN}/icons/cooldown.png`;

/** Some com a imagem que a CDN não tem (item de evento, habilidade sem ícone) em vez de mostrar o quadro quebrado. */
export function Icone({ src, className }: { src: string; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      decoding="async"
      className={cn("shrink-0 rounded-sm bg-bg-deep object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.6)]", className)}
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
    />
  );
}

/** Nome do jogo no idioma do site e, embaixo, o nome em inglês que os jogadores falam. */
export function Cabecalho({ icone, nome, ingles, lado }: { icone?: ReactNode; nome: string; ingles?: string; lado?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {icone}
      <div className="min-w-0 flex-1">
        <p className="font-display-condensed text-[1.3rem] font-semibold uppercase leading-[1.05] tracking-[0.01em] text-text-display [text-wrap:balance]">{nome}</p>
        {ingles && <p className="mt-0.5 truncate font-body text-[0.72rem] leading-4 text-text-faded">{ingles}</p>}
      </div>
      {lado}
    </div>
  );
}

/** O custo em ouro com a moeda, no dourado do site. */
export function Custo({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 self-start pt-0.5 font-display-condensed text-lg leading-none tabular-nums text-gold">
      <span aria-hidden="true" className="size-3 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff2b3,#e0b04a_48%,#9a6a1c)] shadow-[0_0_0_1px_rgba(0,0,0,0.5)]" />
      <span className="sr-only">{rotulo}: </span>
      {valor}
    </span>
  );
}

/** Intervalo entre usos e custo de mana, com o relógio e o quadrado azul do jogo. */
export function TempoEMana({ recarga, mana, rotulos }: { recarga?: string; mana?: string; rotulos: { recarga: string; mana: string } }) {
  if (!recarga && !mana) return null;
  return (
    <span className="flex shrink-0 items-center gap-3 font-body text-[0.75rem] font-semibold tabular-nums">
      {recarga && (
        <span className="flex items-center gap-1 text-text-body">
          <img src={ICONE_RECARGA} alt={rotulos.recarga} className="size-3.5 opacity-90" />
          {recarga}
        </span>
      )}
      {mana && (
        <span className="flex items-center gap-1 text-[#8ec2ff]">
          <span aria-hidden="true" className="size-3 rounded-[2px] bg-[linear-gradient(135deg,#6fb3ff,#1f5fd0)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)]" />
          <span className="sr-only">{rotulos.mana}: </span>
          {mana}
        </span>
      )}
    </span>
  );
}

/** Uma seção da caixinha, separada da de cima por um fio discreto. */
export function Secao({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("border-t border-white/[0.06] px-3 py-2.5", className)}>{children}</div>;
}

/** Enquanto a dica chega: o ícone já conhecido e duas linhas no lugar do texto. */
export function Esqueleto({ icone }: { icone?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-3" aria-hidden="true">
      {icone}
      <div className="flex flex-1 flex-col gap-2">
        <span className="h-3.5 w-2/3 animate-pulse rounded-sm bg-white/[0.08]" />
        <span className="h-2.5 w-1/3 animate-pulse rounded-sm bg-white/[0.05]" />
      </div>
    </div>
  );
}
