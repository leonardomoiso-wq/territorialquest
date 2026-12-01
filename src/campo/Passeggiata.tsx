"use client";

import { useEffect, useRef, useState } from "react";
import { useWakeLock } from "@/campo/explore";
import { nextPrompt, stopped, type Prompt } from "@/domain/quiet";
import { formatDuration, formatMeters, metersBetween, type LngLat } from "@/domain/walk";
import { Icon } from "@/ui/icons";
import { cx } from "@/ui/kit";

/** Qualcosa da annunciare camminando: un luogo, un racconto, un contributo. */
export interface Nearby { key: string; label: string; sub: string; at: LngLat }
interface Kept { prompt: Prompt; value: string; at: LngLat | null }

const NEAR = 40, GAP_ANNOUNCE = 75_000, GAP_SOSTA = 5 * 60_000;
const read = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v == null ? d : v === "1"; } catch { return d; } };
const write = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* memoria non disponibile */ } };
const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* non supportato */ } };

/**
 * Passeggiata: lo schermo si fa da parte. Fondo scuro, un cerchio che respira, niente punti né numeri.
 * Vicino alle cose una vibrazione e, se si vuole, una voce calma dice una frase sola.
 * Quando ci si ferma arriva una sosta con una domanda; alla fine una cartolina del cammino.
 * Il percorso resta solo sul telefono, per la cartolina: non viene salvato.
 */
export default function Passeggiata({ open, onClose, position, things, title, onAnswer, answerNote }: {
  open: boolean; onClose: () => void; position: LngLat | null; things: Nearby[]; title: string;
  /** Salva la risposta di una sosta (Campo: diventa un rilievo di sensazione). Senza, resta nella cartolina. */
  onAnswer?: (p: Prompt, value: string, at: LngLat | null) => Promise<void> | void;
  answerNote?: string;
}) {
  useWakeLock(open);
  const [voice, setVoice] = useState(() => (typeof window === "undefined" ? false : read("tq-quiet-voice", false)));
  const [buzz, setBuzz] = useState(() => (typeof window === "undefined" ? true : read("tq-quiet-buzz", true)));
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<Nearby | null>(null);
  const [sosta, setSosta] = useState<Prompt | null>(null);
  const [value, setValue] = useState("");
  const [kept, setKept] = useState<Kept[]>([]);
  const [met, setMet] = useState<Nearby[]>([]);
  /** Cartolina: fotografia del cammino presa quando si conclude. */
  const [card, setCard] = useState<{ track: LngLat[]; walked: number; elapsed: number } | null>(null);
  const postcard = !!card;
  const [startedAt, setStartedAt] = useState(0);
  const track = useRef<{ at: LngLat; t: number }[]>([]);
  const announced = useRef(new Set<string>());
  const last = useRef({ announce: 0, sosta: 0 });
  const asked = useRef<string[]>([]);

  // nuova passeggiata: si azzera tutto
  useEffect(() => {
    if (!open) return;
    // i riferimenti si azzerano subito, prima che arrivi la prima posizione; lo stato appena dopo
    track.current = []; announced.current = new Set(); last.current = { announce: 0, sosta: Date.now() }; asked.current = [];
    const t = setTimeout(() => { setStartedAt(Date.now()); setKept([]); setMet([]); setCard(null); setSosta(null); setNotice(null); }, 0);
    return () => clearTimeout(t);
  }, [open]);

  // orologio lento: basta una volta ogni 5 secondi
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [open]);

  const speak = (text: string) => {
    if (!voice || typeof speechSynthesis === "undefined") return;
    const u = new SpeechSynthesisUtterance(text); u.lang = "it-IT"; u.rate = 0.9; u.pitch = 0.95;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  };

  // ogni nuova posizione: si annota per la cartolina, si annuncia ciò che è vicino, si riconosce una sosta
  useEffect(() => {
    if (!open || !position || postcard) return;
    const t = Date.now();
    track.current = [...track.current.filter((p) => t - p.t < 3 * 3600_000), { at: position, t }];
    const close = things.filter((x) => !announced.current.has(x.key) && metersBetween(position, x.at) <= NEAR)
      .sort((a, b) => metersBetween(position, a.at) - metersBetween(position, b.at))[0];
    let next: Nearby | null = null, pause: Prompt | null = null;
    if (close && t - last.current.announce > GAP_ANNOUNCE) {
      announced.current.add(close.key); last.current.announce = t; next = close;
      if (buzz) vibrate([20, 80, 20]);
      speak(`Vicino a te: ${close.label}.`);
    }
    if (!sosta && t - last.current.sosta > GAP_SOSTA && stopped(track.current, t)) {
      last.current.sosta = t; pause = nextPrompt(asked.current, t); asked.current.push(pause.id);
      if (buzz) vibrate(40);
      speak(pause.text);
    }
    const id = setTimeout(() => {
      if (next) { setNotice(next); setMet((m) => [...m, next!]); }
      if (pause) { setSosta(pause); setValue(""); }
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position?.[0], position?.[1], open]);

  // l'annuncio sparisce da solo dopo qualche secondo
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 9000); return () => clearTimeout(t); }, [notice]);

  const stopHere = () => {
    const p = nextPrompt(asked.current); asked.current.push(p.id);
    last.current.sosta = Date.now(); setSosta(p); setValue(""); speak(p.text);
  };
  const keep = async (v: string) => {
    if (!sosta) return;
    const k = { prompt: sosta, value: v, at: position };
    setKept((list) => [...list, k]); setSosta(null);
    if (v && onAnswer) await onAnswer(sosta, v, position);
  };

  const conclude = () => {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    const tr = track.current;
    const walked = tr.reduce((s, p, i, a) => (i ? s + Math.min(60, metersBetween(a[i - 1].at, p.at)) : 0), 0);
    setCard({ track: tr.map((p) => p.at), walked, elapsed: Date.now() - startedAt });
  };

  if (!open) return null;
  const elapsed = startedAt ? now - startedAt : 0;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-night text-cream" role="dialog" aria-modal aria-label="Passeggiata">
      {/* in alto, piccolo: dove siamo e da quanto */}
      <div className="flex items-center justify-between p-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-cream/60">
        <span className="label truncate">{title}</span>
        <span className="label num">{formatDuration(elapsed)}</span>
      </div>

      {postcard ? (
        <Postcard track={card.track} kept={kept} met={met} walked={card.walked} elapsed={card.elapsed} note={answerNote} onClose={onClose} />
      ) : (
        <>
          <div className="relative grid flex-1 place-items-center">
            {/* il cerchio respira: 5 secondi dentro, 5 fuori */}
            <span className="absolute size-44 animate-[breathe_10s_ease-in-out_infinite] rounded-full bg-glow/10" />
            <span className="absolute size-24 animate-[breathe_10s_ease-in-out_infinite] rounded-full bg-glow/20 [animation-delay:.4s]" />
            <span className={cx("size-3 rounded-full bg-glow", !position && "opacity-40")} />

            {notice && !sosta && (
              <div className="absolute bottom-6 mx-6 max-w-sm animate-rise text-center">
                <p className="label text-cream/50">Vicino a te</p>
                <p className="serif mt-2 text-[28px] leading-tight">{notice.label}</p>
                <p className="mt-1 text-sm text-cream/60">{notice.sub}</p>
              </div>
            )}
            {!position && <p className="absolute bottom-6 text-sm text-cream/50">Cerco la posizione…</p>}
          </div>

          {sosta && (
            <div className="mx-4 mb-4 animate-rise rounded-panel bg-white/6 p-5">
              <p className="label text-cream/50">Sosta</p>
              <p className="serif mt-2 text-[26px] leading-tight">{sosta.text}</p>
              {sosta.answer === "parola" && (
                <form onSubmit={(e) => { e.preventDefault(); keep(value.trim()); }} className="mt-4 flex gap-2">
                  <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} placeholder="Una parola, o poche" aria-label="Risposta"
                    className="h-12 min-w-0 flex-1 rounded-full border border-white/20 bg-transparent px-4 text-cream outline-none placeholder:text-cream/30 focus:border-glow" />
                  <button type="submit" disabled={!value.trim()} className="h-12 rounded-full bg-glow px-5 font-medium text-ink disabled:opacity-40">Lascia</button>
                </form>
              )}
              {sosta.answer === "scala" && (
                <div className="mt-4">
                  <div className="flex justify-between gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" onClick={() => keep(String(n))} className="num grid size-12 place-items-center rounded-full border border-white/20 text-lg transition active:scale-95 hover:bg-white/10">{n}</button>
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs text-cream/50"><span>{sosta.low}</span><span>{sosta.high}</span></div>
                </div>
              )}
              <button type="button" onClick={() => keep("")} className="mt-3 h-10 text-sm text-cream/60 underline-offset-4 hover:underline">
                {sosta.answer === "respiro" ? "Fatto, riprendo a camminare" : "Solo un respiro, riprendo"}
              </button>
            </div>
          )}

          {/* in basso: poche cose, grandi, sotto il pollice */}
          <div className="flex items-center justify-between gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-1.5">
              <button type="button" onClick={() => { setVoice(!voice); write("tq-quiet-voice", !voice); if (voice && typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); }} aria-pressed={voice}
                className={cx("grid size-12 place-items-center rounded-full border border-white/15", voice ? "bg-white/15 text-cream" : "text-cream/40")} aria-label={voice ? "Voce attiva" : "Voce spenta"}>
                <Icon name="suono" />
              </button>
              <button type="button" onClick={() => { setBuzz(!buzz); write("tq-quiet-buzz", !buzz); }} aria-pressed={buzz}
                className={cx("label grid h-12 place-items-center rounded-full border border-white/15 px-3", buzz ? "bg-white/15 text-cream" : "text-cream/40")}>
                Vibra
              </button>
            </div>
            {!sosta && <button type="button" onClick={stopHere} className="h-12 rounded-full border border-white/20 px-4 text-sm">Fermati qui</button>}
            <button type="button" onClick={conclude} className="h-12 rounded-full bg-cream px-5 text-sm font-medium text-ink">Concludi</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Cartolina della passeggiata: il cammino disegnato a mano, le soste, ciò che si è incontrato. */
function Postcard({ track, kept, met, walked, elapsed, note, onClose }: {
  track: LngLat[]; kept: Kept[]; met: Nearby[]; walked: number; elapsed: number; note?: string; onClose: () => void;
}) {
  const W = 300, H = 180, pad = 16;
  let path = "";
  if (track.length > 1) {
    const k = Math.cos((track[0][1] * Math.PI) / 180);
    const xs = track.map((p) => p[0] * k), ys = track.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = Math.min((W - pad * 2) / (x1 - x0 || 1e-5), (H - pad * 2) / (y1 - y0 || 1e-5));
    path = track.map((p, i) => `${i ? "L" : "M"}${(pad + (p[0] * k - x0) * s).toFixed(1)} ${(H - pad - (p[1] - y0) * s).toFixed(1)}`).join("");
  }
  const day = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="on-paper rounded-[3px] p-5 shadow-[0_20px_40px_-20px_rgb(0_0_0/.6)]">
        <p className="label soft">{day}</p>
        <p className="serif mt-1 text-[30px] leading-tight">Una passeggiata.</p>
        {path ? (
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" aria-label="Il cammino">
            <path d={path} fill="none" stroke="var(--color-glow)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0 7" />
          </svg>
        ) : <p className="soft mt-3 text-sm">Il cammino non è stato registrato: la posizione non è arrivata.</p>}
        <p className="mt-2 text-[15px]">{formatMeters(walked)} in {formatDuration(elapsed)}.</p>
        {kept.filter((k) => k.value).length > 0 && (
          <ul className="mt-4 space-y-2">
            {kept.filter((k) => k.value).map((k, i) => (
              <li key={i}><span className="soft block text-xs">{k.prompt.text}</span><span className="serif text-[20px]">{k.prompt.answer === "scala" ? `${k.value} su 5` : `«${k.value}»`}</span></li>
            ))}
          </ul>
        )}
        {met.length > 0 && <p className="soft mt-4 text-sm">Lungo la strada: {met.map((m) => m.label).join(", ")}.</p>}
        {note && <p className="soft mt-4 text-xs">{note}</p>}
      </div>
      <button type="button" onClick={onClose} className="mt-4 h-12 w-full rounded-full bg-cream font-medium text-ink">Chiudi</button>
    </div>
  );
}
