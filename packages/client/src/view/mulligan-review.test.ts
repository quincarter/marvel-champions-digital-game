import type { InstanceId, PlayerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { CONTINUE_ARM_MS, continueArmed, mulliganReviewOf } from "./mulligan-review.js";

const ids = (...list: string[]): InstanceId[] => list as InstanceId[];
const answered = (swapped: string[]) => ({
  choiceId: "c1",
  playerId: "p1" as PlayerId,
  hand: ids("a", "b", "c"),
  swapped,
});

describe("the wait after a mulligan (#1827)", () => {
  it("names the cards drawn in place of the ones let go of", () => {
    expect(mulliganReviewOf(answered(["b"]), ids("a", "c", "d"))).toEqual({ playerId: "p1", drawn: ["d"] });
  });

  it("counts a card drawn straight back as new", () => {
    expect(mulliganReviewOf(answered(["b"]), ids("a", "c", "b"))?.drawn).toEqual(["b"]);
  });

  it("is skipped when the hand was kept, or nothing could be drawn", () => {
    expect(mulliganReviewOf(answered([]), ids("a", "b", "c"))).toBeNull();
    expect(mulliganReviewOf(answered(["b"]), ids("a", "c"))).toBeNull();
  });

  it("takes no press until Continue has been up a moment", () => {
    expect(continueArmed(null, 10_000)).toBe(false);
    expect(continueArmed(1000, 1000 + CONTINUE_ARM_MS - 1)).toBe(false);
    expect(continueArmed(1000, 1000 + CONTINUE_ARM_MS)).toBe(true);
  });
});
