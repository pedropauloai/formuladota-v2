// PROTÓTIPO: a foto quadrada do jogador (rounded-sm, padrão Steam/Dota), igual nas três direções.

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export function Foto({ src, nome, tamanho, className, style }: { src: string; nome: string; tamanho: number; className?: string; style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={nome}
      width={tamanho}
      height={tamanho}
      draggable={false}
      className={cn("block shrink-0 rounded-sm bg-bg-elevated object-cover", className)}
      style={{ width: tamanho, height: tamanho, objectPosition: "50% 30%", ...style }}
    />
  );
}
