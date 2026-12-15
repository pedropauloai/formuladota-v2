"use client";

// O relatório grátis da última ranked, para quem não assina ver o valor: um toque busca a ranked na OpenDota, monta o
// relatório e abre a página dele. Sem a ranked pública ou com a OpenDota fora, uma linha diz o que houve.

import { useState, useTransition } from "react";
import { FileText } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { plate } from "@/components/v2";
import { pedirRelatorioGratis } from "@/app/minhas-partidas/actions";

export function RelatorioGratis({ rotulo, nota, semRanked, falhou }: { rotulo: string; nota: string; semRanked: string; falhou: string }) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const pedir = () =>
    start(async () => {
      setErro(null);
      try {
        const r = await pedirRelatorioGratis();
        if (r.ok) router.push(`/minhas-partidas/${r.id}`);
        else setErro(r.motivo === "sem_ranked" ? semRanked : falhou);
      } catch {
        // A chamada pode falhar antes de o servidor devolver um resultado.
        setErro(falhou);
      }
    });

  return (
    <div className="space-y-2">
      <button type="button" onClick={pedir} disabled={pendente} className={plate({ kind: "ghost" })} data-relatorio-gratis={pendente ? "pedindo" : "pronto"}>
        <FileText size={14} aria-hidden="true" />
        {rotulo}
      </button>
      <p className="font-body text-xs text-text-muted">{nota}</p>
      {erro && (
        <p role="alert" className="font-body text-sm text-brand-text" data-relatorio-gratis-erro="">
          {erro}
        </p>
      )}
    </div>
  );
}
