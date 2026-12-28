import { describe, expect, it } from "vitest";
import { schemeInDanger, type DangerFacts } from "./scheme-danger.js";

const scheme = (over: Partial<DangerFacts> = {}): DangerFacts => ({
  isMain: true,
  target: 7,
  threat: 6,
  perRound: { total: 1 } as NonNullable<DangerFacts["perRound"]>,
  ...over,
});

describe("a main scheme in danger", () => {
  it("is one the coming threat would fill", () => {
    expect(schemeInDanger(scheme())).toBe(true);
    expect(schemeInDanger(scheme({ threat: 5 }))).toBe(false);
  });

  it("is never a side scheme, one without a target, or one that nothing is coming to", () => {
    expect(schemeInDanger(scheme({ isMain: false }))).toBe(false);
    expect(schemeInDanger(scheme({ target: null }))).toBe(false);
    expect(schemeInDanger(scheme({ perRound: null }))).toBe(false);
    expect(schemeInDanger(scheme({ perRound: { total: -1 } as NonNullable<DangerFacts["perRound"]> }))).toBe(false);
  });
});
