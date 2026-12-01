"use client";

import { useEffect, useState } from "react";
import { Button, Sheet } from "@/ui/kit";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Stato dell'installazione: già installata, richiesta del browser disponibile (Android), oppure iPhone (passi a mano). */
export function useInstall() {
  const [st, setSt] = useState({ standalone: true, ready: false, ios: false });
  useEffect(() => {
    const check = () => setSt({
      standalone: matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
      ready: !!(window as unknown as { __tqInstall?: Event }).__tqInstall,
      ios: /iphone|ipad|ipod/i.test(navigator.userAgent),
    });
    check();
    addEventListener("tq-install", check);
    addEventListener("appinstalled", check);
    return () => { removeEventListener("tq-install", check); removeEventListener("appinstalled", check); };
  }, []);
  const prompt = async () => {
    const e = (window as unknown as { __tqInstall?: Prompt }).__tqInstall;
    if (!e) return false;
    await e.prompt();
    (window as unknown as { __tqInstall?: Prompt }).__tqInstall = undefined;
    return true;
  };
  return { ...st, prompt };
}

/** Istruzioni d'installazione, quando il browser non offre la richiesta automatica (iPhone, Firefox…). */
export function InstallSheet({ open, onClose, ios }: { open: boolean; onClose: () => void; ios: boolean }) {
  const steps = ios
    ? ["Tocca Condividi, il quadrato con la freccia in su, in basso in Safari.", "Scorri e scegli «Aggiungi alla schermata Home».", "Conferma con «Aggiungi»: l'icona compare tra le tue app."]
    : ["Apri il menu del browser, i tre puntini in alto a destra.", "Scegli «Installa app» oppure «Aggiungi a schermata Home».", "Conferma: l'icona compare tra le tue app."];
  return (
    <Sheet open={open} onClose={onClose} kicker="Sulla schermata Home" title="Installa l'app">
      <ol className="space-y-3">
        {steps.map((t, i) => (
          <li key={i} className="flex gap-3">
            <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-ink text-paper">{i + 1}</span>
            <span className="pt-1 text-[15px] leading-snug">{t}</span>
          </li>
        ))}
      </ol>
      <p className="soft mt-4 text-sm">Dall&apos;icona si apre a schermo intero e torna all&apos;ultima campagna. Le pagine già viste si aprono anche senza rete.</p>
      <Button size="lg" className="mt-5 w-full" onClick={onClose}>Ho capito</Button>
    </Sheet>
  );
}

/** Pulsante «Installa l'app»: richiesta del browser se c'è, altrimenti istruzioni. Non compare se già installata. */
export function InstallButton({ className, variant = "outline" }: { className?: string; variant?: "outline" | "primary" | "ghost" }) {
  const inst = useInstall();
  const [help, setHelp] = useState(false);
  if (inst.standalone) return null;
  return (
    <>
      <Button variant={variant} className={className} onClick={async () => { if (!(await inst.prompt())) setHelp(true); }}>Installa l&apos;app</Button>
      <InstallSheet open={help} onClose={() => setHelp(false)} ios={inst.ios} />
    </>
  );
}
