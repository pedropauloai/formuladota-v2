"use client";

// A busca de jogador da mesa, a mesma da cortesia e do Pix fora da loja: pelo nome do Discord, pelo nome da
// Steam ou pelo ID do Dota, enquanto o PPA digita. A cortesia só acha quem tem a Steam vinculada; o Pix fora
// da loja acha também quem não vinculou. Escolhido, o jogador fica no topo do formulário, com "trocar".

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import type { PlayerHit } from "@/lib/loja/fila/admin-search";
import { cn } from "@/lib/utils";
import { buscarJogadores } from "./cortesia-actions";

interface PlayerSearchProps {
  /** O texto fica com quem chama: voltar do "trocar" mostra a mesma busca. */
  query: string;
  setQuery: (query: string) => void;
  onPick: (player: PlayerHit) => void;
  withoutSteam?: boolean;
}

export function PlayerSearch({ query, setQuery, onPick, withoutSteam = false }: PlayerSearchProps) {
  const [hits, setHits] = useState<{ query: string; list: PlayerHit[] } | null>(null);
  const q = query.trim();

  // Busca enquanto digita, com uma pausa curta para não consultar a cada letra.
  useEffect(() => {
    if (q.length < 2) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const list = await buscarJogadores(q, withoutSteam).catch((): PlayerHit[] => []);
      if (alive) setHits({ query: q, list });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, withoutSteam]);
  const list = q.length >= 2 && hits?.query === q ? hits.list : [];
  const searching = q.length >= 2 && hits?.query !== q;

  return (
    <div className="p-2">
      <label className="flex h-10 items-center gap-2 rounded-[var(--radius-button)] border border-white/10 bg-bg-deep px-2.5 focus-within:border-white/25">
        <Search size={15} aria-hidden="true" className="text-text-muted" />
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nome do Discord, nome da Steam ou ID do Dota"
          aria-label="Buscar jogador"
          className="min-w-0 flex-1 bg-transparent text-sm text-text-display placeholder:text-text-faded focus:outline-none"
        />
      </label>
      <div className="mt-1 max-h-72 overflow-y-auto">
        {list.map((h) => (
          <button
            key={h.userId}
            type="button"
            onClick={() => onPick(h)}
            className="flex w-full items-center gap-3 rounded-[4px] px-2 py-2 text-left hover:bg-white/[0.06] focus-visible:bg-white/[0.06] focus-visible:outline-none"
          >
            <UserAvatar src={h.avatarUrl ?? undefined} alt={h.name} fallback={h.name.slice(0, 2).toUpperCase()} size="sm" />
            <span className="min-w-0 flex-1 truncate text-[15px] text-text-display">{h.name}</span>
            <span className="truncate text-sm text-text-muted">{h.dotaId ? `${h.steamPersona ? `Steam ${h.steamPersona} · ` : ""}ID ${h.dotaId}` : "sem Steam"}</span>
          </button>
        ))}
        {q.length >= 2 && (
          <p className={cn("px-2 py-3 text-sm leading-relaxed text-text-muted", list.length > 0 && "hidden")}>
            {searching ? "Buscando…" : withoutSteam ? "Ninguém com esse nome ou ID." : "Ninguém com a Steam vinculada com esse nome ou ID."}
          </p>
        )}
      </div>
    </div>
  );
}

/** O jogador escolhido, no topo do formulário; sem `onChange`, sem o "trocar" (a prévia da mesa). */
export function ChosenPlayer({ player, onChange }: { player: PlayerHit; onChange?: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <UserAvatar src={player.avatarUrl ?? undefined} alt={player.name} fallback={player.name.slice(0, 2).toUpperCase()} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-text-display">{player.name}</p>
        <p className="truncate text-sm text-text-muted">{player.dotaId ? `ID do Dota ${player.dotaId}` : "Sem a Steam vinculada"}</p>
      </div>
      {onChange && (
        <button type="button" className="text-sm text-text-muted underline-offset-2 hover:text-text-display hover:underline" onClick={onChange}>
          trocar
        </button>
      )}
    </div>
  );
}
