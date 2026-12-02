"use client";

// PROTÓTIPO: medidor ao vivo do custo da direção na tela aberta: quadros por segundo (contados pelo
// requestAnimationFrame), contextos WebGL abertos pela página e avatares desenhados.

import { useEffect, useState } from "react";

declare global {
  interface Window {
    /** Contextos WebGL vivos abertos pelo protótipo (o motor da direção B soma aqui). */
    __fdWebgl?: number;
  }
}

interface Leitura {
  fps: number;
  webgl: number;
  avatares: number;
}

export function Medidor() {
  const [leitura, setLeitura] = useState<Leitura | null>(null);

  useEffect(() => {
    let quadros = 0;
    let inicio = performance.now();
    let raf = 0;
    const passo = (agora: number) => {
      quadros += 1;
      if (agora - inicio >= 2000) {
        setLeitura({
          fps: Math.round((quadros * 1000) / (agora - inicio)),
          webgl: window.__fdWebgl ?? 0,
          avatares: document.querySelectorAll("[data-avatar]").length,
        });
        quadros = 0;
        inicio = agora;
      }
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <p data-medidor className="font-display text-xs font-semibold uppercase tracking-wide text-text-faded tabular-nums">
      Agora nesta tela:{" "}
      <span className="text-text-display">{leitura ? `${leitura.fps} FPS` : "medindo..."}</span>
      {" · "}
      <span className="text-text-display">{leitura?.webgl ?? 0} WebGL</span>
      {" · "}
      <span className="text-text-display">{leitura?.avatares ?? 0} avatares</span>
    </p>
  );
}
