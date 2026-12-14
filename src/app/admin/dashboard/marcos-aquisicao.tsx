import { ChevronDown } from "lucide-react";
import type { lerMarcosAquisicao } from "@/lib/admin/painel/aquisicao";
import { Bloco } from "./pecas";

export function MarcosAquisicao({ marcos }: { marcos: Awaited<ReturnType<typeof lerMarcosAquisicao>> }) {
  return (
    <Bloco titulo="Caminho até o Battle Pass" id="marcos-battle-pass" atalho={{ href: "/admin/battlepass", texto: "Recorrência" }}>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {marcos.map((marco, i) => (
          <li key={marco.caminho} className="min-w-0">
            <details className="group rounded-sm border border-white/10 bg-black/20">
              <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold [&::-webkit-details-marker]:hidden">
                <span className="shrink-0 font-display-condensed text-2xl text-gold" aria-hidden="true">0{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-text-display">{marco.titulo}</span>
                  <span className="block text-sm text-text-muted">
                    {marco.sessoes === null ? "Indisponível" : `${marco.sessoes.toLocaleString("pt-BR")} ${marco.sessoes === 1 ? "sessão" : "sessões"}`}
                  </span>
                </span>
                <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-text-muted group-open:rotate-180" />
              </summary>
              <p className="border-t border-white/10 px-4 py-3 text-sm leading-relaxed text-text-muted">{marco.descricao}</p>
            </details>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-text-muted">Contagens independentes no período escolhido. Não acompanham as mesmas pessoas de uma etapa à outra.</p>
    </Bloco>
  );
}
