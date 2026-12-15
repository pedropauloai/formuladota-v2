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

const TELA_MOBILE = "(width < 640px)";
const TELA_DESKTOP = "(width >= 640px)";

function CapturaResponsiva({ captura, mobileSrc, alt, prioridade, janela }: {
  captura: Captura;
  mobileSrc: string;
  alt: string;
  prioridade: boolean;
  janela?: string;
}) {
  return (
    <>
      {prioridade && (
        <>
          <link rel="preload" as="image" media={TELA_MOBILE} href={mobileSrc} />
          <link rel="preload" as="image" media={TELA_DESKTOP} href={captura.src} />
        </>
      )}
      <picture>
        <source media={TELA_MOBILE} srcSet={mobileSrc} />
        {/* Os arquivos já estão em WebP e o otimizador do Next está desativado. */}
        <img
          src={captura.src}
          width={captura.largura}
          height={captura.altura}
          alt={alt}
          loading={prioridade ? "eager" : "lazy"}
          fetchPriority={prioridade ? "high" : undefined}
          decoding="async"
          className={janela ? "absolute inset-0 h-full w-full object-cover object-top" : "block h-auto w-full"}
        />
      </picture>
    </>
  );
}

export function Tela({ captura, alt, legenda, prioridade = false, tamanhos = "(min-width: 1024px) 60vw, 100vw", janela, className }: TelaProps) {
  return (
    <figure className={cn("min-w-0 space-y-2", className)}>
      <div className={lift("dark")}>
        <div className={cn(panel("neutral"), "relative overflow-hidden", janela)}>
          {captura.mobileSrc ? (
            <CapturaResponsiva captura={captura} mobileSrc={captura.mobileSrc} alt={alt} prioridade={prioridade} janela={janela} />
          ) : janela ? (
            <Image src={captura.src} alt={alt} fill priority={prioridade} sizes={tamanhos} className="object-cover object-top" />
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
          {janela && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-bg-deep to-transparent" />}
        </div>
      </div>
      {legenda && <figcaption className={CAPTION}>{legenda}</figcaption>}
    </figure>
  );
}
