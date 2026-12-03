// Uma captura real do produto num painel de metal do kit, com a legenda embaixo. Inteira, ou numa janela de proporção
// fixa que mostra o alto da tela e some em degradê embaixo (a tela continua, como no site).

import Image from "next/image";
import { cn } from "@/lib/utils";
import { lift, panel } from "@/components/v2";
import { CAPTION } from "@/components/battlepass/layout";
import type { Captura } from "./capturas";

interface TelaProps {
  captura: Captura;
  alt: string;
  legenda?: string;
  prioridade?: boolean;
  /** O "sizes" da imagem: a largura que ela ocupa na tela. */
  tamanhos?: string;
  /** Classe de proporção (aspect-*) para mostrar só o alto da captura. */
  janela?: string;
  className?: string;
}

export function Tela({ captura, alt, legenda, prioridade = false, tamanhos = "(min-width: 1024px) 60vw, 100vw", janela, className }: TelaProps) {
  return (
    <figure className={cn("min-w-0 space-y-2", className)}>
      <div className={lift("dark")}>
        <div className={cn(panel("neutral"), "relative overflow-hidden", janela)}>
          {janela ? (
            <>
              <Image src={captura.src} alt={alt} fill priority={prioridade} sizes={tamanhos} className="object-cover object-top" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-bg-deep to-transparent" />
            </>
          ) : (
            <Image
              src={captura.src}
              width={captura.largura}
              height={captura.altura}
              alt={alt}
              priority={prioridade}
              sizes={tamanhos}
              className="block h-auto w-full"
            />
          )}
        </div>
      </div>
      {legenda && <figcaption className={CAPTION}>{legenda}</figcaption>}
    </figure>
  );
}
