import { BASE, HUE } from "@/domain/palette";

/**
 * Personaggio di chi gioca: una sagoma di carta tra tre, più un colore (capelli, cappello, pantaloni).
 * La maglia prende sempre il colore della squadra, così i compagni si riconoscono.
 */
export const CHARACTERS = [
  { id: "esploratrice", label: "Esploratrice", hint: "Zaino in spalla" },
  { id: "cartografo", label: "Cartografo", hint: "Mappa sotto il braccio" },
  { id: "naturalista", label: "Naturalista", hint: "Binocolo e bastone" },
] as const;
/** Colori di capelli, cappello e pantaloni. */
export const TONES = [BASE.ink, HUE.glow, HUE.river, HUE.brick, HUE.leaf, HUE.plum] as const;

export type Character = (typeof CHARACTERS)[number]["id"];
export interface Avatar { char: Character; tone: number }

export const DEFAULT_AVATAR: Avatar = { char: "esploratrice", tone: 0 };

/** Codice salvato nel profilo: «personaggio.carta.colore» (il secondo campo resta per compatibilità). */
export const encodeAvatar = (a: Avatar) => `${a.char}.carta.${a.tone}`;
export function decodeAvatar(code: string | null | undefined): Avatar {
  const [char, , tone] = (code ?? "").split(".");
  return {
    char: CHARACTERS.find((c) => c.id === char)?.id ?? DEFAULT_AVATAR.char,
    tone: Math.min(TONES.length - 1, Math.max(0, Number(tone) || 0)),
  };
}
