"use client";

// O extrato da pessoa nos detalhes da linha da mesa (decisão 30): lido quando o PPA abre os detalhes,
// com o ID de cada partida jogada para conferir na OpenDota. Relido quando o saldo da linha muda.

import { useEffect, useState } from "react";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { StatementList } from "@/components/loja/fila/statement-list";
import { extratoDaPessoa } from "./cortesia-actions";

export function PersonStatement({ bookingId, balance }: { bookingId: string; balance: number }) {
  const [events, setEvents] = useState<StatementEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void extratoDaPessoa(bookingId)
      .catch(() => ({ ok: false as const, error: "Sem conexão com o site agora." }))
      .then((result) => {
        if (!alive) return;
        if (result.ok) {
          setEvents(result.events);
          setError(null);
        } else setError(result.error);
      });
    return () => {
      alive = false;
    };
  }, [bookingId, balance]);
  return (
    <div className="pt-3" data-fila-extrato-mesa>
      <p className="pb-1 text-text-muted">Extrato</p>
      {error && <p className="text-sm text-error">{error}</p>}
      {!error && !events && <p className="text-sm text-text-muted">Carregando…</p>}
      {events && <StatementList events={events} showMatchId />}
    </div>
  );
}
