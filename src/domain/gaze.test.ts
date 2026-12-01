import { describe, expect, it } from "vitest";
import { inView, seen, turn } from "./gaze";

const from: [number, number] = [7.68, 45.08];
const north: [number, number] = [7.68, 45.0818]; // ~200 m a nord
const east: [number, number] = [7.6825, 45.08]; // ~200 m a est

describe("sguardo", () => {
  it("calcola lo scarto con segno", () => {
    expect(turn(10, 350)).toBe(20);
    expect(turn(350, 10)).toBe(-20);
  });
  it("vede ciò che sta davanti e non ciò che sta di lato", () => {
    const g = { from, heading: 0, radius: 300, spread: 70 };
    expect(seen(g, north).inside).toBe(true);
    expect(seen(g, east).inside).toBe(false);
    expect(seen({ ...g, heading: 90 }, east).inside).toBe(true);
  });
  it("ordina per distanza e tiene chi è vicinissimo anche alle spalle", () => {
    const behind: [number, number] = [7.68, 45.0799];
    const r = inView({ from, heading: 0, radius: 300, spread: 70 }, [north, east, behind], (p) => p);
    expect(r.map((x) => x.t)).toEqual([behind, north]);
  });
});
