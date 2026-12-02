"use client";

// "Voltar para <canal de antes>" no Ausente (R25): a sala ativa anotou de onde a pessoa veio, e o botão só aparece
// quando a regra da entrada deixa (a rota acesso responde pela mesma regra, a cada 15 s). O clique faz o caminho do
// mover: na página do Ausente, abre a do canal, que entra sozinha; em outra página, só a voz volta.

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { api } from "./acoes";
import { naPaginaDaSala, type Ativa } from "./registro";
import { trocarDeCanal } from "./seguir-movido";
import type { SessaoSala, SessaoSnapshot } from "./sessao-sala";

const CONFERE_MS = 15_000;

export function useVoltarDoAusente(ativa: Ativa<SessaoSala> | null, snap: SessaoSnapshot): { titulo: string; voltar: () => void } | null {
  const router = useRouter();
  const pathname = usePathname();
  const origem = ativa && snap.fase === "na_sala" && snap.estado?.sala?.ausente ? (ativa.meta.veioDe ?? null) : null;
  const alvo = origem?.roomId ?? null;
  // O canal que a regra da entrada liberou por último (lotou, ficou privado ou baniu: some o botão).
  const [liberado, setLiberado] = useState<string | null>(null);
  useEffect(() => {
    if (!alvo) return;
    let vivo = true;
    const conferir = async () => {
      const r = await api(alvo).acesso();
      if (vivo) setLiberado(r.ok ? alvo : null);
    };
    void conferir();
    const vez = window.setInterval(() => void conferir(), CONFERE_MS);
    return () => {
      vivo = false;
      window.clearInterval(vez);
    };
  }, [alvo]);
  if (!ativa || !origem || liberado !== origem.roomId) return null;
  return { titulo: origem.titulo, voltar: () => void trocarDeCanal(origem, naPaginaDaSala(pathname, ativa.meta), (href) => router.push(href)) };
}
