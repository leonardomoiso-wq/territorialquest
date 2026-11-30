"use client";

import { useEffect, useRef, useState } from "react";
import Island from "@/paper3d/Island";
import { Logo } from "@/ui/kit";

/**
 * Atterraggio: l'isola di carta resta ferma mentre si scorre e si accende una tessera alla volta.
 * Telefono: titolo in alto, isola grande sotto. Computer: titolo a sinistra, isola a destra.
 */
export default function HomeHero() {
  const section = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(0);
  const progress = () => {
    const el = section.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect(), run = Math.max(1, r.height - innerHeight);
    return 0.08 + Math.min(1, Math.max(0, -r.top / run)) * 0.92;
  };
  useEffect(() => {
    const on = () => setLit(Math.min(7, Math.floor(progress() * 7.6)));
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  return (
    <section ref={section} className="relative h-[240dvh] bg-[radial-gradient(120%_70%_at_70%_40%,var(--color-card)_0%,var(--color-paper)_65%)]">
      <div className="sticky top-0 grid h-dvh grid-rows-[auto_auto_1fr] overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
        <header className="relative z-10 flex items-center justify-between p-5 sm:p-7 lg:col-span-2">
          <Logo />
          <span className="glass inline-flex h-9 items-center gap-2 rounded-full px-3.5">
            <span className="size-2 rounded-full bg-glow" />
            <span className="num text-sm">{lit}/7</span>
            <span className="label soft whitespace-nowrap">accese</span>
          </span>
        </header>

        <div className="relative z-10 px-6 text-center lg:self-center lg:pb-24 lg:pl-[8vw] lg:text-left">
          <h1 className="display animate-rise text-[clamp(2.6rem,6.5vw,5.75rem)]">
            Cammini, e la mappa <span className="text-leaf">si accende.</span>
          </h1>
          <p className="soft mx-auto mt-4 max-w-md animate-rise text-lg leading-snug lg:mx-0 [animation-delay:120ms]">
            Un gioco di squadra per conoscere un territorio a piedi.
          </p>
        </div>

        {/* l'isola occupa tutto lo spazio che resta: sotto il titolo su telefono, a destra su computer */}
        <div className="relative min-h-0 lg:row-start-2 lg:col-start-2">
          <Island progress={progress} turn={1.1} className="absolute inset-0" />
          {lit < 7 && (
            <span className="label pointer-events-none absolute bottom-28 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-card/85 px-3 py-1.5 backdrop-blur lg:bottom-12">
              <span className="inline-block h-5 w-3 rounded-full border border-current/60 after:mx-auto after:mt-1 after:block after:size-1 after:animate-bounce after:rounded-full after:bg-current" />
              Scorri
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
