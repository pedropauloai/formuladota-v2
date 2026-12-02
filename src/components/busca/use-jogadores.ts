"use client";

// Os jogadores do site para o que se digitou na busca: pergunta ao servidor (/api/busca/jogadores) a partir de 2 letras,
// depois de uma pausa curta entre as teclas, e cancela a pergunta velha quando chega letra nova.

import { useEffect, useState } from "react";
import { NICK_MIN, type JogadorBusca } from "@/lib/busca/jogadores-regras";

// A pausa entre teclas: digitando corrido, só a última consulta vai ao servidor.
const ESPERA_MS = 250;

interface Resposta {
  jogadores: JogadorBusca[];
  falhou: boolean;
}

export function useJogadores(consulta: string, ativo: boolean): { jogadores: JogadorBusca[]; carregando: boolean; falhou: boolean } {
  const q = consulta.trim();
  const valida = ativo && q.length >= NICK_MIN;
  const [respostas, setRespostas] = useState<Record<string, Resposta>>({});

  useEffect(() => {
    if (!valida) return;
    const controle = new AbortController();
    const espera = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/busca/jogadores?q=${encodeURIComponent(q)}`, { signal: controle.signal });
        const corpo = (await r.json()) as { jogadores?: JogadorBusca[] };
        setRespostas((antes) => ({ ...antes, [q]: { jogadores: r.ok ? (corpo.jogadores ?? []) : [], falhou: !r.ok } }));
      } catch {
        if (!controle.signal.aborted) setRespostas((antes) => ({ ...antes, [q]: { jogadores: [], falhou: true } }));
      }
    }, ESPERA_MS);
    return () => {
      window.clearTimeout(espera);
      controle.abort();
    };
  }, [q, valida]);

  const resposta = valida ? respostas[q] : undefined;
  return { jogadores: resposta?.jogadores ?? [], carregando: valida && !resposta, falhou: resposta?.falhou ?? false };
}
