"use client";

// O campo de busca da barra de cima e o atalho Ctrl+K (Cmd+K no Mac), que abre a busca de qualquer página com a barra.
// O campo é só um botão leve: a paleta (cmdk, catálogo de heróis) só carrega na primeira abertura, por React.lazy, e
// começa a carregar quando o mouse ou o foco chega no campo.

import { lazy, Suspense, useEffect, useRef, useSyncExternalStore, type MouseEvent } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useSound } from "@/lib/sound/hooks";
import type { PaginaRotulada } from "@/lib/busca/paginas";
import { abrirBusca, alternarBusca, fecharBusca, useBusca } from "./busca-store";

const carregarPaleta = () => import("./paleta");
const Paleta = lazy(carregarPaleta);

const semAssinatura = () => () => {};

function ehMac(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(nav.userAgentData?.platform ?? nav.platform ?? "");
}

// Com outro modal aberto (confirmação, configurações, convite) o atalho não empilha a busca por cima dele. O diálogo do
// Base UI não marca aria-modal: aberto, ele leva data-open.
function outroModalAberto(): boolean {
  return [...document.querySelectorAll('[aria-modal="true"], [role="dialog"][data-open], [role="alertdialog"]')].some(
    (el) => el.getAttribute("data-slot") !== "command-dialog",
  );
}

const TECLA = "rounded-[2px] border border-text-display/15 bg-text-display/5 px-1 font-body text-[0.65rem] font-semibold leading-4 text-text-faded";

export function BuscaBarra({ paginas }: { paginas: PaginaRotulada[] }) {
  const t = useTranslations("busca");
  const estado = useBusca();
  const play = useSound();
  // No servidor não há navegador: o atalho nasce "Ctrl" e vira "⌘" no Mac depois de hidratar.
  const mac = useSyncExternalStore(semAssinatura, ehMac, () => false);
  // Hidratado, o atalho já escuta: o e2e espera por isto antes de apertar Ctrl+K.
  const pronto = useSyncExternalStore(semAssinatura, () => true, () => false);
  const vezVista = useRef(estado.vez);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // O preenchimento automático do Chrome dispara keydown sem key: daí o typeof.
      const k = typeof e.key === "string" && e.key.toLowerCase() === "k";
      if ((!k && e.code !== "KeyK") || e.altKey || e.shiftKey || e.repeat || e.isComposing) return;
      // No Mac o Ctrl+K do campo de texto apaga até o fim da linha: lá só o Cmd abre a busca.
      if (!(ehMac() ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || outroModalAberto()) return;
      e.preventDefault();
      alternarBusca();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  // A página saiu com a busca aberta (voltar do navegador): a próxima começa com ela fechada.
  useEffect(() => () => fecharBusca(), []);

  // O clique do cliente a cada abertura, venha de onde vier (campo, atalho ou nome do herói na ficha).
  useEffect(() => {
    if (estado.vez === vezVista.current) return;
    vezVista.current = estado.vez;
    if (estado.aberta) play("click");
  }, [estado.vez, estado.aberta, play]);

  const abrir = (e: MouseEvent<HTMLButtonElement>) => abrirBusca("tudo", e.currentTarget);
  const preCarregar = () => void carregarPaleta();

  return (
    <>
      {/* Campo gravado como o "Buscar amigos" do cliente a partir de 1280 px; abaixo disso, só a lupa. Quando a barra
          aperta (abas da liga, barra do admin), ele encolhe até a lupa em vez de empurrar as outras peças: é a única
          peça da barra que encolhe, e o texto some pelo tamanho dele (container query), não pelo da tela. */}
      <button
        type="button"
        onClick={abrir}
        onPointerEnter={preCarregar}
        onFocus={preCarregar}
        aria-haspopup="dialog"
        aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
        aria-label={t("titulo")}
        data-busca-campo=""
        data-pronta={pronto || undefined}
        className={cn(
          "@container ml-auto flex size-8 shrink-0 items-center rounded-sm text-text-muted outline-none transition-colors",
          "hover:bg-text-display/5 hover:text-text-display focus-visible:ring-2 focus-visible:ring-text-display",
          "xl:h-9 xl:w-48 xl:min-w-9 xl:shrink xl:border xl:border-border-strong xl:bg-bg-deep/80 xl:text-text-faded",
          "xl:shadow-[inset_0_1px_3px_rgb(0_0_0/0.6)] xl:hover:border-text-display/25 xl:hover:bg-bg-deep",
          "2xl:w-56 min-[150rem]:w-72",
        )}
      >
        {/* Apertando, sai primeiro o atalho, depois a palavra: nunca aparece cortada. */}
        <span className="flex w-full min-w-0 items-center justify-center gap-2 @min-[6.5rem]:justify-start @min-[6.5rem]:px-2.5">
          <Search size={16} aria-hidden="true" className="shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left font-display text-[0.78rem] font-semibold uppercase tracking-[0.14em] @min-[6.5rem]:inline">
            {t("campo")}
          </span>
          <span aria-hidden="true" className="hidden shrink-0 items-center gap-0.5 @min-[10rem]:flex">
            <kbd className={TECLA}>{mac ? "⌘" : "Ctrl"}</kbd>
            <kbd className={TECLA}>K</kbd>
          </span>
        </span>
      </button>
      {estado.carregada && (
        <Suspense fallback={null}>
          <Paleta key={estado.vez} estado={estado} paginas={paginas} />
        </Suspense>
      )}
    </>
  );
}
