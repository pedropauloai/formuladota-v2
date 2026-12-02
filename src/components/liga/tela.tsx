// As capturas da /liga num painel de metal do kit, com a legenda embaixo: inteira (Tela) ou num recorte de
// proporção fixa (Recorte), para o cartão de cada passo da partida.

import Image from "next/image";
import { cn } from "@/lib/utils";
import { lift, panel } from "@/components/v2";
import type { Captura } from "./capturas";
import { CAPTION } from "./layout";

export function Tela({
  captura,
  alt,
  legenda,
  prioridade = false,
  tamanhos = "(min-width: 1024px) 60vw, 100vw",
  className,
}: {
  captura: Captura;
  alt: string;
  legenda?: string;
  prioridade?: boolean;
  /** O "sizes" da imagem: a largura que ela ocupa na tela. */
  tamanhos?: string;
  className?: string;
}) {
  return (
    <figure className={cn("space-y-2", className)}>
      <div className={lift("dark")}>
        <div className={cn(panel("neutral"), "overflow-hidden")}>
          <Image
            src={captura.src}
            width={captura.largura}
            height={captura.altura}
            alt={alt}
            priority={prioridade}
            sizes={tamanhos}
            className="block h-auto w-full"
          />
        </div>
      </div>
      {legenda && <figcaption className={CAPTION}>{legenda}</figcaption>}
    </figure>
  );
}

export function Recorte({
  captura,
  alt,
  posicao = "50% 0%",
  proporcao = "aspect-[16/10]",
}: {
  captura: Captura;
  alt: string;
  /** O ponto da captura que fica à vista (object-position). */
  posicao?: string;
  proporcao?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-sm border border-border-subtle bg-bg-deep", proporcao)}>
      <Image
        src={captura.src}
        alt={alt}
        fill
        sizes="(min-width: 1024px) 20vw, 50vw"
        className="object-cover"
        style={{ objectPosition: posicao }}
      />
    </div>
  );
}
