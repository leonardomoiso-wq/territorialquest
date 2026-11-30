"use client";

import { useState } from "react";
import { decodeAvatar, encodeAvatar, HATS, ITEMS, TONES, type Avatar } from "@/domain/avatar";
import Paper3D from "@/paper3d/Paper3D";
import { Button, cx, Label, Sheet } from "@/ui/kit";

/** Scelta tra poche opzioni, a pillole. */
function Chips<T extends string>({ list, value, pick }: { list: readonly { id: T; label: string }[]; value: T; pick: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((o) => (
        <button key={o.id} type="button" onClick={() => pick(o.id)}
          className={cx("h-10 rounded-full border px-3.5 text-[14px] transition", value === o.id ? "border-ink bg-ink text-paper" : "hairline hover:bg-ink/5")}>{o.label}</button>
      ))}
    </div>
  );
}

/** Scelta del personaggio: anteprima 3D che gira, poi cappello, oggetto e colore. */
export function AvatarSheet({ open, onClose, color, value, onSave }: {
  open: boolean; onClose: () => void; color: string; value: string | null; onSave: (code: string) => Promise<void> | void;
}) {
  const [av, setAv] = useState<Avatar | null>(null);
  const cur = av ?? decodeAvatar(value);
  const set = (p: Partial<Avatar>) => setAv({ ...cur, ...p });
  return (
    <Sheet open={open} onClose={() => { setAv(null); onClose(); }} kicker="Il tuo personaggio" title="Chi cammina?">
      <div className="space-y-5">
        <div className="ritaglio">
          {open && <Paper3D subject={{ kind: "figura", id: encodeAvatar(cur) }} accent={color} className="mx-auto aspect-square w-full max-w-72" />}
        </div>
        <div><Label className="mb-2 block">In testa</Label><Chips list={HATS} value={cur.hat} pick={(hat) => set({ hat })} /></div>
        <div><Label className="mb-2 block">Con sé</Label><Chips list={ITEMS} value={cur.item} pick={(item) => set({ item })} /></div>
        <div>
          <Label className="mb-2 block">Colore</Label>
          <div className="flex gap-2">
            {TONES.map((t, i) => (
              <button key={t} type="button" aria-label={`Colore ${i + 1}`} onClick={() => set({ tone: i })}
                className={cx("size-10 rounded-full ring-offset-2 ring-offset-card transition", cur.tone === i ? "ring-2 ring-ink" : "")} style={{ background: t }} />
            ))}
          </div>
        </div>
        <p className="soft text-xs">Il colore della maglia è quello della tua squadra.</p>
        <Button size="lg" className="w-full" onClick={() => onSave(encodeAvatar(cur))}>Salva il personaggio</Button>
      </div>
    </Sheet>
  );
}
