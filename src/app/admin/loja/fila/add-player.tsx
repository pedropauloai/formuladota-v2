"use client";

// Cortesia (tecla A): o PPA acha o jogador pelo nome do Discord, pelo nome da Steam ou pelo ID do
// Dota e põe na fila sem pagamento, com as partidas que quiser. Quem já tem cortesia na fila ganha
// as partidas a mais na mesma entrada.

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { UserPlus } from "lucide-react";
import type { PlayerHit } from "@/lib/loja/fila/admin-search";
import { cn } from "@/lib/utils";
import { darCortesia } from "./cortesia-actions";
import { ChosenPlayer, PlayerSearch } from "./player-search";
import { MatchStepper, OpButton, POPUP } from "./ui";
import { useAction } from "./use-console";

function Finder({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<PlayerHit | null>(null);
  const [matches, setMatches] = useState(1);
  const { pending, run } = useAction();

  if (!chosen) return <PlayerSearch query={query} setQuery={setQuery} onPick={setChosen} />;
  return (
    <div className="space-y-4 p-4">
      <ChosenPlayer player={chosen} onChange={() => setChosen(null)} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] text-text-body">Partidas</span>
        <MatchStepper value={matches} onChange={setMatches} label="Partidas de cortesia" />
      </div>
      <OpButton
        tone="go"
        size="md"
        className="w-full"
        pending={pending}
        onClick={() => run({ action: () => darCortesia(chosen.userId, matches), success: `${chosen.name} está na fila (cortesia).`, onDone: onClose })}
        data-fila-dar-cortesia
      >
        Pôr na fila sem pagamento
      </OpButton>
    </div>
  );
}

export function AddPlayer({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  return (
    <Popover.Root open={open} onOpenChange={(next) => setOpen(next)}>
      <Popover.Trigger render={<OpButton tone="neutral" size="sm" kbd="A" icon={<UserPlus size={15} aria-hidden="true" />} data-fila-por-na-fila />}>
        Pôr na fila
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-[var(--z-system)]">
          <Popover.Popup className={cn(POPUP, "w-[420px] max-w-[calc(100vw-2rem)] p-0")}>{open && <Finder onClose={() => setOpen(false)} />}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
