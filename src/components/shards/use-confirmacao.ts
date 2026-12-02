"use client";

// Segundo toque nas ações que não têm volta (trocar Shards, desistir de um pacote): o primeiro toque arma o botão,
// que volta sozinho depois de alguns segundos sem o segundo.

import { useEffect, useState } from "react";

export function useConfirmacao(ms = 5000) {
  const [alvo, setAlvo] = useState<string | null>(null);
  useEffect(() => {
    if (!alvo) return;
    const timer = setTimeout(() => setAlvo(null), ms);
    return () => clearTimeout(timer);
  }, [alvo, ms]);
  return { alvo, armar: setAlvo, desarmar: () => setAlvo(null) };
}
