import { metersBetween, type LngLat } from "@/domain/walk";

/** Come si risponde a una sosta: una parola, una scala da 1 a 5, oppure solo un respiro. */
export type Answer = "parola" | "scala" | "respiro";
export interface Prompt { id: string; text: string; answer: Answer; low?: string; high?: string }

/** Domande generiche delle soste: brevi, aperte, sui sensi e sul tempo del luogo. */
export const PROMPTS: Prompt[] = [
  { id: "sentire", text: "Che cosa senti adesso?", answer: "parola" },
  { id: "suono", text: "Qual è il suono più vicino? E il più lontano?", answer: "parola" },
  { id: "luce", text: "Com'è la luce, qui?", answer: "parola" },
  { id: "odore", text: "C'è un odore che riconosci?", answer: "parola" },
  { id: "uguale", text: "Che cosa, qui, è uguale da cinquant'anni?", answer: "parola" },
  { id: "mancare", text: "Che cosa ti mancherebbe, se sparisse?", answer: "parola" },
  { id: "parola", text: "Una parola per questo posto.", answer: "parola" },
  { id: "calma", text: "Quanto ti senti a tuo agio?", answer: "scala", low: "Per niente", high: "Del tutto" },
  { id: "rumore", text: "Quanto è rumoroso?", answer: "scala", low: "Silenzio", high: "Assordante" },
  { id: "restare", text: "Quanto resteresti qui?", answer: "scala", low: "Me ne vado", high: "Resterei a lungo" },
  { id: "respiro", text: "Tre respiri lenti. Guarda in alto.", answer: "respiro" },
  { id: "dettaglio", text: "Cerca un dettaglio che nessuno guarda.", answer: "parola" },
];

/** Prossima domanda, senza ripetere quelle già fatte finché ce ne sono altre. */
export function nextPrompt(asked: string[], seed = Date.now()): Prompt {
  const left = PROMPTS.filter((p) => !asked.includes(p.id));
  const pool = left.length ? left : PROMPTS;
  return pool[Math.abs(Math.floor(seed / 997)) % pool.length];
}

/**
 * Ci si è fermati? Vero se negli ultimi `window` secondi tutte le posizioni stanno entro `radius` metri
 * dalla prima (il GPS in città oscilla di 10–20 m, quindi il raggio è largo).
 */
export function stopped(track: { at: LngLat; t: number }[], now: number, window = 60, radius = 18): boolean {
  const recent = track.filter((p) => now - p.t <= window * 1000);
  if (recent.length < 3 || now - recent[0].t < window * 1000 * 0.8) return false;
  return recent.every((p) => metersBetween(recent[0].at, p.at) <= radius);
}
