import { miniProfileThemeCss } from "@/lib/cosmetics";

/** A capa já equipada vira uma faixa no cabeçalho. Sem controle extra nem arte padrão. */
export function CapaMiniperfil({ fundo }: { fundo?: string | null }) {
  const thumb = miniProfileThemeCss(fundo ?? null);
  if (!thumb) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-x-3 -top-3 -bottom-3 -z-10 rounded-t-sm bg-cover bg-center"
      style={{
        backgroundImage: thumb,
        maskImage: "linear-gradient(to bottom, #000, transparent), linear-gradient(to right, #000, transparent 70%)",
        opacity: 0.18,
      }}
    />
  );
}
