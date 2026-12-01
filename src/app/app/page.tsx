"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/ui/kit";

/** Avvio dall'icona sulla schermata Home: si torna all'ultima campagna aperta, altrimenti all'ingresso con codice. */
export default function AppStart() {
  const router = useRouter();
  useEffect(() => {
    let last: string | null = null;
    try { last = localStorage.getItem("tq-last-campaign"); } catch { /* memoria non disponibile */ }
    router.replace(last ? `/campo/${last}` : "/entra");
  }, [router]);
  return <main className="on-paper grid min-h-dvh place-items-center"><Spinner label="Apro la mappa" /></main>;
}
