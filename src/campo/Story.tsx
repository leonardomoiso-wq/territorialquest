"use client";

import { useState } from "react";
import Island from "@/paper3d/Island";
import { Button, cx, Label } from "@/ui/kit";

const STEPS = [
  { kicker: "All'inizio", line: ["La mappa è", "spenta."], body: "Questo territorio lo attraversano in tanti, ma nessuno lo conosce davvero. Per ora è una distesa grigia." },
  { kicker: "Cammina", line: ["Ogni passo", "la accende."], body: "Premi Parti e muoviti. Ogni zona che attraversi si accende, per te e per le altre squadre." },
  { kicker: "Raccogli", line: ["Quello che vedi", "le dà colore."], body: "Una foto, un passaggio di persone, una sensazione, un numero, una storia, un'idea. Scatti adesso, scrivi due righe quando ti fermi." },
  { kicker: "Conferma", line: ["Vale solo", "insieme."], body: "Un rilievo vale punti quando un'altra squadra passa di lì e lo conferma. Non c'è classifica: c'è un solo punteggio, ed è di tutti." },
];

/** Racconto d'apertura: una schermata per volta, come si gioca e perché. */
export default function Story({ campaign, onDone }: { campaign: string; onDone: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i], last = i === STEPS.length - 1;
  return (
    <div className="on-ink fixed inset-0 z-[60] flex flex-col overflow-hidden" role="dialog" aria-modal aria-label="Come si gioca">
      {/* l'isola parte spenta e si accende una schermata dopo l'altra */}
      <Island progress={() => [0.02, 0.4, 0.75, 1][i]} turn={0.8} className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%]" />
      <div className="relative flex items-center justify-between p-5 sm:p-7">
        <Label>{campaign}</Label>
        <button onClick={onDone} className="label soft transition hover:text-paper">Salta</button>
      </div>
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col justify-start px-7 pt-[4dvh] pb-[44dvh]" key={i}>
        <Label className="animate-rise">{String(i + 1).padStart(2, "0")} – {step.kicker}</Label>
        <h2 className="serif mt-4 animate-rise text-[clamp(3.25rem,13vw,6rem)] leading-[0.95] [animation-delay:70ms]">
          {step.line[0]}<br /><span className={cx(i > 0 && "text-glow")}>{step.line[1]}</span>
        </h2>
        <p className="soft mt-6 max-w-md animate-rise text-lg leading-snug [animation-delay:140ms]">{step.body}</p>
      </div>
      <div className="relative flex items-center gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {STEPS.map((_, n) => <span key={n} className={cx("h-1 rounded-full transition-all duration-500", n === i ? "w-10 bg-glow" : n < i ? "w-4 bg-paper/60" : "w-4 bg-paper/20")} />)}
        </div>
        {i > 0 && <Button variant="outline" className="bg-ink/70 backdrop-blur" onClick={() => setI(i - 1)}>Indietro</Button>}
        <Button variant="glow" size="lg" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? "Ho capito, si parte" : "Avanti"}</Button>
      </div>
    </div>
  );
}
