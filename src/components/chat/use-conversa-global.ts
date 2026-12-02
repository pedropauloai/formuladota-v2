"use client";

// A conversa global dentro da ChatBar: as linhas, o próprio silêncio e a última mensagem da pessoa, para o aviso do ritmo
// e da repetição sair na hora, sem ida ao servidor (que confere de novo, e o banco também). Lê as últimas e assina o
// canal só com o chat aberto; a cada conexão lê de novo, e a leitura manda no que cobre.

import { useCallback, useMemo, useRef, useState } from "react";
import { enviarChatGlobal, lerChatGlobal, type MotivoRecusa } from "@/actions/chat-global";
import { decidirEnvio } from "@/lib/chat-global/regras";
import { mesclarLinhas, substituirPelaLeitura, tirarLinha, type LinhaGlobal } from "@/lib/chat-global/linha";
import { useChatGlobal } from "@/lib/realtime/use-chat-global";

export interface ProblemaDoEnvio {
  motivo: MotivoRecusa;
  ate?: string | null;
  esperaMs?: number;
}

interface Opcoes {
  /** O tópico do Broadcast, ou null com a chave desligada. */
  topico: string | null;
  /** O chat aberto: só aí lê e assina. */
  aberto: boolean;
  eu: string | null;
  /** Mensagem nova de outra pessoa (a ChatBar decide se marca a aba). */
  aoChegar: () => void;
}

export function useConversaGlobal({ topico, aberto, eu, aoChegar }: Opcoes) {
  const [linhas, setLinhas] = useState<LinhaGlobal[]>([]);
  const [silencio, setSilencio] = useState<{ ate: string | null } | null>(null);
  const [carregado, setCarregado] = useState(false);
  const ultima = useRef<{ chave: string; em: number } | null>(null);

  const ler = useCallback(async () => {
    const r = await lerChatGlobal();
    if (!r.ok) return;
    setLinhas((atual) => substituirPelaLeitura(atual, r.estado.linhas));
    setSilencio(r.estado.silencio);
    setCarregado(true);
  }, []);

  const eventos = useMemo(
    () => ({
      mensagem: (l: LinhaGlobal) => {
        setLinhas((atual) => mesclarLinhas(atual, [l]));
        if (l.autorId !== eu) aoChegar();
      },
      apagada: (id: number) => setLinhas((atual) => tirarLinha(atual, id)),
      conectou: () => void ler(),
    }),
    [eu, aoChegar, ler],
  );
  useChatGlobal(aberto ? topico : null, eventos);

  /** Devolve o problema a mostrar em uma linha, ou null quando a mensagem saiu. */
  const enviar = useCallback(
    async (texto: string): Promise<ProblemaDoEnvio | null> => {
      const silencios = silencio ? [{ ate: silencio.ate, revogadoEm: null }] : [];
      const local = decidirEnvio({ texto, agora: Date.now(), ultima: ultima.current, silencios });
      if (!local.ok) return { motivo: local.motivo, ate: local.ate, esperaMs: local.esperaMs };
      const r = await enviarChatGlobal({ texto });
      if (r.ok) {
        ultima.current = { chave: local.chave, em: Date.now() };
        setLinhas((atual) => mesclarLinhas(atual, [r.linha]));
        return null;
      }
      if (r.motivo === "silenciado") setSilencio({ ate: r.ate ?? null });
      return { motivo: r.motivo, ate: r.ate, esperaMs: r.esperaMs };
    },
    [silencio],
  );

  const tirar = useCallback((id: number) => setLinhas((atual) => tirarLinha(atual, id)), []);

  return { linhas, silencio, carregado, enviar, tirar };
}
