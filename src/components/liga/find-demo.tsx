"use client";

import { useState } from "react";
import { QueueRoleCount, QueueRoleIcon } from "@/components/queue/queue-role";
import type { QueuePosition } from "@/lib/queue/constants";
import { plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { FIND_DEMO_IDEAL, findDemoCount, proximoFindDemo, type FindDemoRole } from "./find-demo-state";

function LinhaDaFuncao({ role, pos, label, selected, count, onSelect }: {
  role: FindDemoRole; pos: QueuePosition; label: string; selected: boolean;
  count: number; onSelect: (r: FindDemoRole) => void;
}) {
  return (
    <li>
      <button type="button" aria-pressed={selected} onClick={() => onSelect(role)} data-demo-role={role}
        className={cn("flex min-h-11 w-full items-center gap-3 rounded-sm border px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
          selected ? "border-play-primary/70 bg-play-primary/10 text-text-display" : "border-border-subtle bg-bg-deep/70 text-text-body hover:border-border-strong")}>
        <QueueRoleIcon pos={pos} size={18} />
        <span className="min-w-0 flex-1 break-words text-sm">{label}</span>
        <QueueRoleCount pos={pos} count={count} target={FIND_DEMO_IDEAL} />
      </button>
    </li>
  );
}

type FuncaoDemo = { role: FindDemoRole; pos: QueuePosition; label: string; selected: string; searching: string };
type TextosDemo = { title: string; notice: string; roles: string; start: string; stop: string };

export function FindDemo({ funcoes, textos }: { funcoes: FuncaoDemo[]; textos: TextosDemo }) {
  const [estado, setEstado] = useState({ role: "safelane" as FindDemoRole, ativo: false });
  const atual = funcoes.find((f) => f.role === estado.role);
  return (
    <section aria-labelledby="liga-find-demo" data-liga-find-demo className="space-y-3">
      <header className="space-y-1">
        <h3 id="liga-find-demo" className="font-display-condensed text-2xl uppercase text-text-display">{textos.title}</h3>
        <p className="text-sm text-text-body">{textos.notice}</p>
      </header>
      <ul className="space-y-1.5" aria-label={textos.roles}>
        {funcoes.map((r) => (
          <LinhaDaFuncao key={r.role} role={r.role} pos={r.pos} label={r.label}
            selected={estado.role === r.role} count={findDemoCount(r.role, estado)}
            onSelect={(role) => setEstado((atual) => proximoFindDemo(atual, { tipo: "funcao", role }))} />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="min-w-0 text-sm text-text-body">
          {estado.ativo ? atual?.searching : atual?.selected}
        </p>
        <button type="button" className={plate({ kind: estado.ativo ? "ghost" : "cta", small: true })}
          onClick={() => setEstado((atual) => proximoFindDemo(atual, { tipo: atual.ativo ? "sair" : "iniciar" }))}>
          {estado.ativo ? textos.stop : textos.start}
        </button>
      </div>
    </section>
  );
}
