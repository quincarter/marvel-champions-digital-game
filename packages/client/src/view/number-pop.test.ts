import { describe, expect, it } from "vitest";
import { NUMBER_POP_MS, numberPop } from "./number-pop.js";

describe("the number that bursts over a card", () => {
  it("grows past its size, settles, and stays readable until it floats away", () => {
    expect(numberPop(147).scale).toBeGreaterThan(1.1);
    expect(numberPop(252)).toEqual({ scale: 1, angle: 0, alpha: 1, dy: 0 });
    expect(numberPop(800)).toMatchObject({ scale: 1, alpha: 1, dy: 0 });
    expect(numberPop(950).dy).toBeLessThan(0);
    expect(numberPop(950).alpha).toBeLessThan(1);
  });

  it("starts small and ends unseen, whatever time a slow frame asks for", () => {
    expect(numberPop(-5).scale).toBe(0.2);
    expect(numberPop(NUMBER_POP_MS + 400).alpha).toBe(0);
  });
});
