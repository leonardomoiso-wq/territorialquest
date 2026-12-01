import { bearing, metersBetween, type LngLat } from "@/domain/walk";

/** Lo sguardo di chi cammina: da dove, verso dove (gradi da nord), quanto lontano e quanto largo. */
export interface Gaze { from: LngLat; heading: number; radius: number; spread: number }

export const GAZE = { radius: 300, spread: 70 };

/** Differenza d'angolo con segno, in gradi tra -180 e 180 (positivo = a destra). */
export const turn = (to: number, from: number) => ((to - from + 540) % 360) - 180;

/** Dove sta un punto rispetto allo sguardo: distanza, scarto (gradi, + a destra) e se è dentro il ventaglio. */
export function seen(g: Gaze, at: LngLat) {
  const m = metersBetween(g.from, at);
  const off = m < 1 ? 0 : turn(bearing(g.from, at), g.heading);
  return { m, off, inside: m <= g.radius && Math.abs(off) <= g.spread / 2 };
}

/** Elementi dentro il ventaglio, dal più vicino; chi è vicinissimo (entro 25 m) conta sempre, anche alle spalle. */
export function inView<T>(g: Gaze, items: T[], where: (t: T) => LngLat) {
  return items
    .map((t) => ({ t, ...seen(g, where(t)) }))
    .filter((x) => x.inside || x.m <= 25)
    .sort((a, b) => a.m - b.m);
}

/** Poligono del ventaglio per la mappa (anello di coordinate). */
export function cone(g: Gaze, steps = 18): LngLat[] {
  const [lng, lat] = g.from;
  const k = Math.cos((lat * Math.PI) / 180);
  const pts: LngLat[] = [g.from];
  for (let i = 0; i <= steps; i++) {
    const a = ((g.heading - g.spread / 2 + (g.spread * i) / steps) * Math.PI) / 180;
    pts.push([lng + (g.radius * Math.sin(a)) / (111320 * k), lat + (g.radius * Math.cos(a)) / 110540]);
  }
  pts.push(g.from);
  return pts;
}
