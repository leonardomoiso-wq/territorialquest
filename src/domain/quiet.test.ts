import { describe, expect, it } from "vitest";
import { nextPrompt, PROMPTS, stopped } from "./quiet";

describe("passeggiata", () => {
  it("non ripete le domande finché ce ne sono altre", () => {
    const asked = PROMPTS.slice(0, -1).map((p) => p.id);
    expect(nextPrompt(asked).id).toBe(PROMPTS[PROMPTS.length - 1].id);
  });
  it("riconosce una sosta e non scambia il cammino per una sosta", () => {
    const t0 = 1_000_000;
    const still = [5, 25, 45, 62].map((s, i) => ({ at: [7.68 + i * 0.00002, 45.08] as [number, number], t: t0 + s * 1000 }));
    expect(stopped(still, t0 + 62000)).toBe(true);
    const moving = [5, 25, 45, 62].map((s, i) => ({ at: [7.68 + i * 0.0004, 45.08] as [number, number], t: t0 + s * 1000 }));
    expect(stopped(moving, t0 + 62000)).toBe(false);
  });
});
