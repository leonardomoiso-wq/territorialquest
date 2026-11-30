import { BASE, HUE } from "@/domain/palette";

/** Personaggio di chi gioca: cappello, oggetto in mano, colore dei vestiti. Il corpo prende il colore della squadra. */
export const HATS = [
  { id: "nessuno", label: "Niente" },
  { id: "berretto", label: "Berretto" },
  { id: "cappello", label: "Cappello" },
  { id: "cuffia", label: "Cuffia" },
  { id: "caschetto", label: "Caschetto" },
] as const;
export const ITEMS = [
  { id: "zaino", label: "Zaino" },
  { id: "macchina", label: "Macchina foto" },
  { id: "mappa", label: "Mappa" },
  { id: "bastone", label: "Bastone" },
  { id: "binocolo", label: "Binocolo" },
] as const;
/** Colori di cappello, pantaloni e accessori. */
export const TONES = [BASE.ink, HUE.glow, HUE.river, HUE.brick, HUE.leaf, HUE.plum] as const;

export type Hat = (typeof HATS)[number]["id"];
export type Item = (typeof ITEMS)[number]["id"];
export interface Avatar { hat: Hat; item: Item; tone: number }

export const DEFAULT_AVATAR: Avatar = { hat: "berretto", item: "zaino", tone: 0 };

/** Codice compatto salvato nel profilo: «cappello.oggetto.colore». */
export const encodeAvatar = (a: Avatar) => `${a.hat}.${a.item}.${a.tone}`;
export function decodeAvatar(code: string | null | undefined): Avatar {
  const [hat, item, tone] = (code ?? "").split(".");
  return {
    hat: (HATS.find((h) => h.id === hat)?.id ?? DEFAULT_AVATAR.hat),
    item: (ITEMS.find((i) => i.id === item)?.id ?? DEFAULT_AVATAR.item),
    tone: Math.min(TONES.length - 1, Math.max(0, Number(tone) || 0)),
  };
}
