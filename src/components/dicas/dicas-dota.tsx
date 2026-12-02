"use client";

// Um ouvinte só para todas as dicas do site: qualquer elemento com data-dica (src/lib/dota/dicas/alvo.ts) abre a
// caixinha no mouse e no foco do teclado. A primeira abre depois de um respiro curto, para correr o mouse por uma
// fileira de ícones sem piscar; com uma aberta, a vizinha troca na hora. Fecha ao sair, no Esc, ao rolar a tela e
// ao redimensionar. O desenho da caixinha (bolha-dica.tsx) só carrega no primeiro mouse em cima de um ícone.

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { lerAlvo, type LadoDica } from "@/lib/dota/dicas/alvo";
import type { Idioma } from "@/lib/dota/dicas/carregar";
import type { BolhaDicaProps } from "./bolha-dica";

const carregarBolha = () => import("./bolha-dica");
const BolhaDica = lazy(carregarBolha);

const RESPIRO_MS = 90;
// Até este tempo depois de fechar uma, a próxima ainda abre na hora.
const COLADA_MS = 400;
const LADOS: readonly LadoDica[] = ["top", "bottom", "left", "right"];

type Aberta = Omit<BolhaDicaProps, "idioma" | "aoFechar"> & { chave: number };

const idiomaDe = (locale: string): Idioma => (locale === "en" || locale === "es" ? locale : "pt");
const alvoDe = (no: EventTarget | null) => (no instanceof Element ? no.closest<HTMLElement>("[data-dica]") : null);

export function DicasDota() {
  const idioma = idiomaDe(useLocale());
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const fecharRef = useRef<() => void>(() => {});
  const aoFechar = useCallback(() => fecharRef.current(), []);

  useEffect(() => {
    let atual: HTMLElement | null = null;
    let espera: number | undefined;
    let abertaAgora = false;
    let fechouEm = -Infinity;
    let contador = 0;

    const fechar = () => {
      window.clearTimeout(espera);
      if (abertaAgora) fechouEm = performance.now();
      abertaAgora = false;
      atual = null;
      setAberta(null);
    };
    fecharRef.current = fechar;

    const abrir = (el: HTMLElement, jaFoco: boolean) => {
      const alvo = lerAlvo(el.dataset.dica);
      if (!alvo) return;
      window.clearTimeout(espera);
      atual = el;
      void carregarBolha().then((m) => m.preCarregar(alvo, idioma));
      const colada = abertaAgora || performance.now() - fechouEm < COLADA_MS;
      const lado = LADOS.find((l) => l === el.dataset.dicaLado) ?? "top";
      const mostrar = () => {
        abertaAgora = true;
        setAberta({ el, alvo, lado, instantanea: colada, chave: ++contador });
      };
      if (jaFoco || colada) mostrar();
      else espera = window.setTimeout(mostrar, RESPIRO_MS);
    };

    const sobre = (e: PointerEvent) => {
      const el = alvoDe(e.target);
      if (el === atual) return;
      if (el) abrir(el, false);
      else if (atual) fechar();
    };
    const saiuDaJanela = (e: PointerEvent) => {
      if (!e.relatedTarget && atual) fechar();
    };
    const foco = (e: FocusEvent) => {
      const el = alvoDe(e.target);
      if (el && el !== atual) abrir(el, true);
    };
    const desfoco = (e: FocusEvent) => {
      if (atual && !(e.relatedTarget instanceof Node && atual.contains(e.relatedTarget))) fechar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && atual) fechar();
    };
    const mexeu = () => {
      if (atual) fechar();
    };

    document.addEventListener("pointerover", sobre);
    document.addEventListener("pointerout", saiuDaJanela);
    document.addEventListener("focusin", foco);
    document.addEventListener("focusout", desfoco);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", mexeu, { capture: true, passive: true });
    window.addEventListener("resize", mexeu, { passive: true });
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener("pointerover", sobre);
      document.removeEventListener("pointerout", saiuDaJanela);
      document.removeEventListener("focusin", foco);
      document.removeEventListener("focusout", desfoco);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", mexeu, { capture: true });
      window.removeEventListener("resize", mexeu);
    };
  }, [idioma]);

  if (!aberta) return null;
  const { chave, ...props } = aberta;
  return (
    <Suspense fallback={null}>
      <BolhaDica key={chave} {...props} idioma={idioma} aoFechar={aoFechar} />
    </Suspense>
  );
}
