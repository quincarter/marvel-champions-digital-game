import { describe, expect, it } from "vitest";
import { NUMBER_POP_MS, numberPop } from "./number-pop.js";

describe("the number that bursts over a card", () => {
  it("is at its biggest in the first tenth of a second", () => {
    expect(numberPop(90).scale).toBeGreaterThan(1.1);
    expect(numberPop(90).scale).toBeGreaterThan(numberPop(40).scale);
    expect(numberPop(90).scale).toBeGreaterThan(numberPop(160).scale);
  });

  it("settles, stays readable, and floats away from about 650 ms", () => {
    expect(numberPop(400)).toEqual({ scale: 1, angle: 0, alpha: 1, dy: 0 });
    expect(numberPop(600)).toMatchObject({ scale: 1, alpha: 1, dy: 0 });
    expect(numberPop(750).dy).toBeLessThan(0);
    expect(numberPop(750).alpha).toBeLessThan(1);
  });

  it("starts small and ends unseen, whatever time a slow frame asks for", () => {
    expect(numberPop(-5).scale).toBe(0.2);
    expect(numberPop(NUMBER_POP_MS + 400).alpha).toBe(0);
  });
});
