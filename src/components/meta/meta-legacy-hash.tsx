"use client";

import { useEffect } from "react";

// Keep links shared before the data views were separated working.
export function MetaLegacyHash() {
  useEffect(() => {
    const redirect = () => {
      if (window.location.hash !== "#meta-7000") return;
      const url = new URL(window.location.href);
      url.searchParams.set("view", "7000");
      url.hash = "";
      window.location.replace(url);
    };
    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, []);
  return null;
}
