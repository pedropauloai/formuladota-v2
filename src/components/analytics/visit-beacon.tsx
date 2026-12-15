"use client";

// Conta a visita por aba (sessionStorage) e cada página nova por onde a aba passa (o funil da home:
// quantas sessões chegam à fila), uma vez por caminho. Manda de novo quando a URL traz campanha
// nova (utm_*), para o cookie de origem acompanhar o último link clicado. Não identifica ninguém.

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isReportDetailPath, isUntrackedPreviewPath, pageviewPath, RELATORIO_ABERTO, shouldSendPageview } from "@/lib/funil/paginas";

import { createVisitDelivery } from "@/lib/funil/entrega-visita";

const KEY = "fd_visita";
const PAGES_KEY = "fd_paginas";

function newSessionId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

function readSentPaths(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(PAGES_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function sessionIdForTab(): string {
  const existing = window.sessionStorage.getItem(KEY);
  if (existing) return existing;
  const id = newSessionId();
  window.sessionStorage.setItem(KEY,id);
  return id;
}

const deliver = createVisitDelivery({
  rememberPath(path) {
    const sent = readSentPaths();
    if (!sent.includes(path)) window.sessionStorage.setItem(PAGES_KEY, JSON.stringify([...sent, path].slice(-100)));
  },
});

export function VisitBeacon() {
  const pathname = usePathname();
  const params = useSearchParams();
  const historicoConta = pathname === "/me" && params.get("tab") === "conta";
  useEffect(() => {
    try {
      const hasCampaign = /[?&]utm_[a-z]+=/i.test(window.location.search);
      const url = new URL(window.location.href);
      if (isReportDetailPath(url.pathname) || isUntrackedPreviewPath(url.pathname)) return;
      const path = pageviewPath(url);
      if (!shouldSendPageview(readSentPaths(), path, hasCampaign)) return;
      const sessionId = sessionIdForTab();
      void deliver(path, () => fetch("/api/visita", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        keepalive: true,
        body: JSON.stringify({ sessionId, url: window.location.href, referrer: document.referrer || null }),
      }));
    } catch {
      // Aba anônima sem sessionStorage: a visita fica sem contar, e o site segue igual.
    }
  }, [pathname, historicoConta]);
  return null;
}

// Só é montado pelo servidor junto com um relatório que a conta já pode ver.
export function ReportOpenedBeacon() {
  useEffect(() => {
    try {
      if (!shouldSendPageview(readSentPaths(), RELATORIO_ABERTO, false)) return;
      const sessionId = sessionIdForTab();
      void deliver(RELATORIO_ABERTO, () => fetch("/api/visita", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        body: JSON.stringify({ sessionId, url: new URL(RELATORIO_ABERTO,window.location.origin).href, referrer: null }),
      }));
    } catch {
      // A leitura não depende de armazenamento nem do envio de métricas.
    }
  }, []);
  return null;
}
