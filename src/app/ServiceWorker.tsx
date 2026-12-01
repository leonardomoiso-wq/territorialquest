"use client";

import { useEffect } from "react";

/**
 * Registra il service worker (solo nella versione pubblicata) e tiene da parte la richiesta
 * d'installazione del browser, così il pulsante «Installa l'app» può usarla quando serve.
 */
export default function ServiceWorker() {
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); (window as unknown as { __tqInstall?: Event }).__tqInstall = e; dispatchEvent(new Event("tq-install")); };
    addEventListener("beforeinstallprompt", keep);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    }
    return () => removeEventListener("beforeinstallprompt", keep);
  }, []);
  return null;
}
