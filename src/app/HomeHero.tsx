"use client";

import { useEffect, useRef, useState } from "react";
import Island from "@/paper3d/Island";
import { Kick, Label, Logo } from "@/ui/kit";

const STEPS = ["Città", "Bosco", "Fiume", "Colline", "Campi", "Costa", "Fabbriche"];

/**
 * Atterraggio: l'isola di carta resta ferma mentre si scorre e si accende una tessera alla volta.
 * È la promessa del gioco in un gesto: cammini (scorri) e la mappa si accende.
 */
export default function HomeHero() {
  const section = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(0);
  const progress = () => {
    const el = section.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect(), run = Math.max(1, r.height - innerHeight);
    // un poco acceso già all'arrivo, tutto acceso a fine tratto
    return 0.08 + Math.min(1, Math.max(0, -r.top / run)) * 0.92;
  };
  useEffect(() => {
    const on = () => setLit(Math.min(7, Math.floor(progress() * 7.6)));
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  return (
    <section ref={section} className="relative h-[260dvh] bg-[radial-gradient(120%_70%_at_50%_0%,var(--color-card)_0%,var(--color-paper)_60%)]">
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
        <header className="relative z-10 flex items-start justify-between p-5 sm:p-7">
          <Logo />
          <span className="glass inline-flex h-9 items-center gap-2 rounded-full px-3.5">
            <span className="size-2 rounded-full bg-glow" />
            <span className="num text-sm">{lit}/7</span>
            <span className="label soft whitespace-nowrap">zone accese</span>
          </span>
        </header>

        <div className="relative z-10 mx-auto max-w-4xl px-6 pt-[3dvh] text-center sm:pt-[5dvh]">
          <Kick n="01" className="animate-rise bg-card">Ricerca sul campo, in squadra</Kick>
          <h1 className="display mt-5 animate-rise text-[clamp(2.5rem,7.5vw,6rem)] [animation-delay:80ms]">
            Cammini, e la mappa <span className="text-leaf">si accende.</span>
          </h1>
          <p className="soft mx-auto mt-4 max-w-xl animate-rise text-[17px] leading-snug tracking-[-0.01em] sm:text-lg [animation-delay:160ms]">
            Un gioco di squadra per conoscere un territorio a piedi. Nessuna classifica: si vince quando il luogo è conosciuto, da tutti.
          </p>
        </div>

        <Island progress={progress} turn={1.1} className="absolute inset-x-0 bottom-0 h-[58%] sm:h-[62%]" />

        <div className="pointer-events-none relative z-10 mt-auto flex flex-col items-center gap-2 pb-28">
          <span className="label inline-flex items-center gap-2 rounded-full bg-card/85 px-3 py-1.5 backdrop-blur">
            {lit < 7
              ? <><span className="inline-block h-5 w-3 rounded-full border border-current/60 after:mx-auto after:mt-1 after:block after:size-1 after:animate-bounce after:rounded-full after:bg-current" />Scorri per camminare</>
              : <>Mappa accesa, insieme</>}
          </span>
          <Label className="rounded-full bg-card/70 px-2 py-0.5">{lit ? STEPS.slice(0, lit).join(" – ") : "Tutto ancora spento"}</Label>
        </div>
      </div>
    </section>
  );
}
