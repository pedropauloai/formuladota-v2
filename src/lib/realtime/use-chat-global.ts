"use client";

// O chat global em tempo real pelo Broadcast do Realtime, num canal privado que o navegador só ouve (migration 300): o
// evento "mensagem" traz a linha pública e "apagada" traz o id. O tópico é fixo e o cliente reaproveita o canal pelo
// nome, então só a ChatBar assina, uma vez por página, e só com o chat aberto. A cada conexão (a primeira e a que volta
// depois de cair) avisa quem usa, que lê as últimas de novo para cobrir o que passou no meio.

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { lerLinha, type LinhaGlobal } from "@/lib/chat-global/linha";

export interface EventosDoChatGlobal {
  mensagem: (linha: LinhaGlobal) => void;
  apagada: (id: number) => void;
  conectou: () => void;
}

export function useChatGlobal(topico: string | null, eventos: EventosDoChatGlobal) {
  const ref = useRef(eventos);
  useEffect(() => {
    ref.current = eventos;
  }, [eventos]);

  useEffect(() => {
    if (!topico) return;
    const supabase = createClient();
    const canal = supabase
      .channel(topico, { config: { private: true } })
      .on("broadcast", { event: "mensagem" }, (m) => {
        const linha = lerLinha(m.payload);
        if (linha) ref.current.mensagem(linha);
      })
      .on("broadcast", { event: "apagada" }, (m) => {
        const id = Number((m.payload as { id?: unknown } | null)?.id);
        if (Number.isSafeInteger(id) && id > 0) ref.current.apagada(id);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") ref.current.conectou();
      });
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [topico]);
}
