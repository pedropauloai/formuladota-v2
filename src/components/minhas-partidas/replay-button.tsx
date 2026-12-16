"use client";

import { lazy, Suspense, useId, useState } from "react";
import { Map } from "lucide-react";
import { plate } from "@/components/v2";

const RelatorioReplay = lazy(() => import("./replay"));
export function RelatorioReplayButton({ id, label, loading }: { id: string; label: string; loading: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <section className="space-y-2" aria-label={label}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(o => !o)} className={plate({ kind: "ghost" })}>
        <Map size={16} aria-hidden="true" /> {label}
      </button>
      <div id={panelId} hidden={!open}>
        {open && <Suspense fallback={<p role="status" className="px-2 py-4 text-sm">{loading}</p>}><RelatorioReplay key={id} id={id} /></Suspense>}
      </div>
    </section>
  );
}
