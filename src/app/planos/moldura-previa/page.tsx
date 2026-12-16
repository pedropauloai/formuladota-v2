import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { LogoPlate, plateClass, topBarSkin } from "@/components/client-shell/top-bar-chrome";
import { cn } from "@/lib/utils";
import { TracadoPreview } from "./tracado-preview";

export const metadata: Metadata = {
  title: "Molduras · Prévia FORMULADOTA",
  description: "Compare oito prévias de moldura e os três modelos de mérito em um perfil de exemplo.",
  robots: { index: false, follow: false },
};

export default function MolduraPreviaPage() {
  // Apenas as peças visuais da barra. Não montar ClientShell, chat, identidade
  // da conta, ações de inventário ou checkout numa demonstração pública.
  return (
    <div lang="pt-BR" className="relative min-h-svh">
      <header className={cn(topBarSkin, "relative z-[var(--z-overlay)] flex h-12 items-center justify-between gap-2 px-3 xl:h-14 xl:px-5")}>
        <LogoPlate label="FORMULADOTA, página inicial" href="/" staticPreview />
        <a href="/planos" className={cn(plateClass("cta"), "shrink-0 font-display text-sm font-semibold text-text-display")}>
          <ChevronLeft size={16} aria-hidden="true" />
          Voltar aos planos
        </a>
      </header>
      <main>
        <TracadoPreview />
      </main>
    </div>
  );
}
