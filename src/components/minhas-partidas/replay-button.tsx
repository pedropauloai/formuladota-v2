"use client";

import { lazy, Suspense, useId, useState, type ReactNode } from "react";
import { ChevronDown, Map } from "lucide-react";
import { plate } from "@/components/v2";
import { cn } from "@/lib/utils";

const RelatorioReplay = lazy(() => import("./replay"));
type Props = {
  id: string;
  enabled: boolean;
  label: string;
  loading: string;
  heading: ReactNode;
  children: ReactNode;
};

export function RelatorioReplayButton({ id, enabled, label, loading, heading, children }: Props) {
  const [open, setOpen] = useState(true);
  const panelId = useId();
  return (
    <section className="min-w-0 space-y-2" aria-label={enabled ? label : undefined}>
      <header>
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-1 pt-2 pb-1">
          {heading}
          {enabled && (
            <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(o => !o)}
              className={cn(plate({ kind: "ghost", small: true }), "ml-auto min-h-11 gap-2 max-sm:px-2")}>
              <Map size={16} aria-hidden="true" /> <span className="max-sm:sr-only">{label}</span>
              <ChevronDown size={15} aria-hidden="true" className={open ? "rotate-180" : undefined} />
            </button>
          )}
        </div>
        {children}
      </header>
      {enabled && (
        <div id={panelId} hidden={!open}>
          {open && <Suspense fallback={<p role="status" className="px-2 py-4 text-sm">{loading}</p>}><RelatorioReplay key={id} id={id} /></Suspense>}
        </div>
      )}
    </section>
  );
}
