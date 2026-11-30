"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { chooseTeam, joinCampaign } from "@/lib/data";
import { useAction } from "@/lib/hooks";
import Island from "@/paper3d/Island";
import { Button, Label, Logo, Notice } from "@/ui/kit";

function Join() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState((params.get("codice") ?? "").toUpperCase());
  /** Invito di una squadra: dopo l'ingresso si entra direttamente in quella squadra. */
  const team = params.get("squadra");
  const { busy, error, run } = useAction();
  // l'isola si accende un pezzo per ogni carattere del codice; all'ingresso si accende tutta
  const progress = () => (busy ? 1 : Math.min(0.86, code.length / 7));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const id = await joinCampaign(code);
      if (team) { try { await chooseTeam(id, team, null); } catch { /* squadra non più disponibile: la sceglierà in Campo */ } }
      router.push(`/campo/${id}`);
    });
  };

  return (
    <main className="on-paper relative grid min-h-dvh grid-rows-[auto_auto_1fr] overflow-hidden p-5 sm:p-7 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <Link href="/" className="relative lg:col-span-2"><Logo /></Link>
      <Island progress={progress} turn={0.7} className="-mx-5 h-[34dvh] min-h-56 sm:-mx-7 lg:order-2 lg:h-auto" />
      <form onSubmit={submit} className="relative mx-auto w-full max-w-md self-start pb-16 text-center lg:self-center">
        <Label>Codice campagna</Label>
        <h1 className="serif mt-3 animate-rise text-[clamp(2.75rem,11vw,4rem)]">Dove si esplora?</h1>
        <input
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
          aria-label="Codice campagna" placeholder="······" autoFocus autoCapitalize="characters" autoComplete="off" spellCheck={false}
          className="num mt-8 h-20 w-full rounded-panel border-2 hairline bg-card text-center text-[40px] tracking-[0.3em] uppercase outline-none transition placeholder:text-ink/20 focus:border-ink"
        />
        <p className="soft mt-3 text-sm">{team ? "Sei stato invitato in una squadra: entri direttamente con i tuoi compagni." : "Te lo dà chi organizza la campagna. A ogni lettera si accende un pezzo di mappa."}</p>
        {error && <div className="mt-5 text-left"><Notice tone="error">{error}</Notice></div>}
        <Button type="submit" size="lg" variant="glow" className="mt-8 w-full" disabled={busy || code.length < 4}>
          {busy ? "Entro…" : "Entra nella campagna"}
        </Button>
        <Link href="/studio" className="soft mt-6 inline-block text-sm underline-offset-4 hover:underline">
          Le mie campagne
        </Link>
      </form>
    </main>
  );
}

export default function Entra() {
  return (
    <Suspense>
      <Join />
    </Suspense>
  );
}
