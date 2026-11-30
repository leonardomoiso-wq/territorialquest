"use client";

import { useState } from "react";
import { CHARACTERS, decodeAvatar, encodeAvatar, TONES, type Avatar } from "@/domain/avatar";
import Paper3D, { Paper3DThumb } from "@/paper3d/Paper3D";
import { Button, cx, Label, Sheet } from "@/ui/kit";

/** Scelta del personaggio: tre sagome di carta, anteprima che gira, un colore. */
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
          {open && <Paper3D subject={{ kind: "figura", id: encodeAvatar(cur) }} accent={color} className="mx-auto aspect-square w-full max-w-64" />}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {CHARACTERS.map((ch) => (
            <button key={ch.id} type="button" onClick={() => set({ char: ch.id })}
              className={cx("ritaglio flex flex-col items-center p-1.5 pb-2 transition active:scale-95", cur.char === ch.id && "!shadow-[0_0_0_3px_var(--color-ink)]")}>
              <Paper3DThumb subject={{ kind: "figura", id: encodeAvatar({ char: ch.id, tone: cur.tone }) }} accent={color} className="aspect-square w-full" alt="" />
              <span className="text-[14px] font-medium leading-tight">{ch.label}</span>
              <span className="soft text-[11px] leading-tight">{ch.hint}</span>
            </button>
          ))}
        </div>
        <div>
          <Label className="mb-2 block">Colore</Label>
          <div className="flex gap-2">
            {TONES.map((t, i) => (
              <button key={t} type="button" aria-label={`Colore ${i + 1}`} onClick={() => set({ tone: i })}
                className={cx("size-10 rounded-full ring-offset-2 ring-offset-card transition", cur.tone === i ? "ring-2 ring-ink" : "")} style={{ background: t }} />
            ))}
          </div>
          <p className="soft mt-2 text-xs">La maglia è del colore della tua squadra.</p>
        </div>
        <Button size="lg" className="w-full" onClick={() => onSave(encodeAvatar(cur))}>Salva il personaggio</Button>
      </div>
    </Sheet>
  );
}
