"use client";

// A paleta da busca do site (Ctrl+K): a partida pelo ID, os heróis (pelos apelidos do doteiro), os jogadores do site e
// as páginas, no cmdk dentro do diálogo do Base UI. Carrega sob demanda (React.lazy no busca-barra.tsx): o catálogo de
// heróis e o cmdk não pesam no carregamento das páginas. Na ficha do herói, escolher outro herói mantém faixa, aba e
// função (src/lib/busca/troca-heroi.ts).

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import type { PaginaRotulada } from "@/lib/busca/paginas";
import { trocaHref } from "@/lib/busca/troca-heroi";
import { Command, CommandDialog, CommandDialogClose, CommandInput, CommandList } from "@/components/ui/command";
import { abrirConfiguracoes } from "@/components/client-shell/configuracoes-evento";
import { elementoDeRetorno, fecharBusca, mudarModo, type EstadoBusca } from "./busca-store";
import { ListaDeResultados, useResultados } from "./paleta-resultados";

const FECHAR = "flex size-9 shrink-0 items-center justify-center rounded-sm text-text-faded transition-colors hover:bg-text-display/10 hover:text-text-display focus-visible:outline-2 focus-visible:outline-text-display";

export default function Paleta({ estado, paginas }: { estado: EstadoBusca; paginas: PaginaRotulada[] }) {
  const t = useTranslations("busca");
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  // O que roda quando a saída do diálogo termina (abrir as configurações): o foco já voltou ao lugar.
  const depoisDeFechar = useRef<(() => void) | null>(null);
  const [busca, setBusca] = useState("");
  const [escolhido, setEscolhido] = useState("");
  const soHerois = estado.modo === "herois";
  const r = useResultados(busca, { aberta: estado.aberta, soHerois, paginas });
  // A linha escolhida some da lista (chegou outra resposta): a primeira passa a ser a escolhida.
  const ativo = r.valores.includes(escolhido) ? escolhido : (r.valores[0] ?? "");
  // O leitor de tela ouve quantos resultados vieram, sem tirar o foco do campo (WCAG 4.1.3).
  const anuncio = busca.trim() && !r.carregando ? t("resultados", { n: r.valores.length }) : "";

  const ir = (href: string) => {
    fecharBusca();
    router.push(href);
  };
  const acoes = {
    heroiAtual: estado.ficha?.heroId ?? null,
    heroiHref: (id: number, slug: string) => (estado.ficha ? trocaHref(slug, id, estado.ficha.troca) : `/meta/${slug}`),
    ir,
    fechar: fecharBusca,
    abrirPagina: (p: PaginaRotulada) => {
      if (p.href) return ir(p.href);
      depoisDeFechar.current = abrirConfiguracoes;
      fecharBusca();
    },
  };
  const tirarFiltro = () => {
    mudarModo("tudo");
    campo.current?.focus();
  };

  return (
    <CommandDialog
      open={estado.aberta}
      onOpenChange={(aberta) => {
        if (!aberta) fecharBusca();
      }}
      onOpenChangeComplete={(aberta) => {
        if (aberta) return;
        depoisDeFechar.current?.();
        depoisDeFechar.current = null;
      }}
      title={t("titulo")}
      initialFocus={campo}
      finalFocus={() => elementoDeRetorno() ?? true}
    >
      <Command shouldFilter={false} loop vimBindings={false} value={ativo} onValueChange={setEscolhido} label={t("titulo")}>
        <CommandInput
          ref={campo}
          value={busca}
          onValueChange={(v) => {
            setBusca(v);
            setEscolhido("");
          }}
          onKeyDown={(e) => {
            // Apagar com o campo vazio tira o filtro de heróis, como num campo de etiquetas.
            if (e.key === "Backspace" && soHerois && busca === "") {
              e.preventDefault();
              mudarModo("tudo");
            }
          }}
          placeholder={soHerois ? t("placeholderHerois") : t("placeholder")}
          inicio={
            soHerois && (
              <button type="button" onClick={tirarFiltro} aria-label={t("tirarFiltro")} className={cn(plate({ kind: "tag", tone: "gold" }), "shrink-0 gap-1")}>
                {t("filtroHerois")}
                <X size={12} aria-hidden="true" />
              </button>
            )
          }
          fim={
            <CommandDialogClose label={t("fechar")} className={FECHAR}>
              <X size={18} aria-hidden="true" />
            </CommandDialogClose>
          }
        />
        <CommandList>
          <ListaDeResultados r={r} busca={busca} acoes={acoes} />
        </CommandList>
      </Command>
      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </CommandDialog>
  );
}
