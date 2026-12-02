"use client";

// O fim da /liga: quantos Sim faltam (o número do banco, o mesmo da primeira dobra), o botão de votar e o de
// copiar o link da página para chamar quem joga junto.

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CtaWarp, plate } from "@/components/v2";
import { META_LIGA } from "@/lib/enquete/liga";
import { useEnqueteDaPagina } from "./enquete-liga-provider";

function CopiarLink() {
  const t = useTranslations("shell.enqueteLiga");
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/liga`);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sem permissão da área de transferência: o endereço continua na barra do navegador.
    }
  };
  return (
    <button type="button" data-liga-copiar onClick={copiar} className={cn(plate({ kind: "ghost" }), "gap-2")}>
      {copiado ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
      <span aria-live="polite">{copiado ? t("linkCopiado") : t("copiarLink")}</span>
    </button>
  );
}

/** titulos.falta: o título já no plural certo para cada número que falta (1 a 50), montado no servidor. */
export function LigaFim({ titulos, texto }: { titulos: { falta: Record<number, string>; meta: string }; texto: string }) {
  const t = useTranslations("shell.enqueteLiga");
  const enquete = useEnqueteDaPagina();
  if (!enquete) return null;
  const { estado } = enquete;
  const falta = Math.max(0, META_LIGA - estado.sim);
  const titulo = falta === 0 ? titulos.meta : (titulos.falta[falta] ?? titulos.meta);
  return (
    <div className="flex flex-col items-center gap-5 text-center" data-liga-fim>
      <h2 className="font-display-condensed text-[2.4rem] uppercase leading-[0.9] text-text-display md:text-[3.2rem]">{titulo}</h2>
      <p className="max-w-xl font-body text-base text-text-body">{texto}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {estado.minha !== "sim" && (
          <button type="button" data-liga-votar-fim disabled={enquete.pendente} onClick={() => enquete.votar("sim")} className={plate({ kind: "cta", large: true })}>
            <CtaWarp />
            <Check size={20} aria-hidden="true" />
            {t("votarSim")}
          </button>
        )}
        <CopiarLink />
      </div>
    </div>
  );
}
