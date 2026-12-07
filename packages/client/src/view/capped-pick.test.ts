import { describe, expect, it } from "vitest";
import type { PendingChoice } from "@mc/engine";
import { cappedOptionIds, cappedToggle, pickCapNoteOf, pickCapOf, wrappedNoteExtra } from "./capped-pick.js";

const capped = (atMost: number): Pick<PendingChoice, "prompt"> =>
  ({
    prompt: { kind: "chooseCostCards", atMostOf: { cards: ["gem", "coin", "ring"], atMost } },
  }) as unknown as Pick<PendingChoice, "prompt">;
const plain = { prompt: { kind: "chooseCostCards" } } as unknown as Pick<PendingChoice, "prompt">;

describe("a card pick capped for the random discard (#1235)", () => {
  it("caps nothing without atMostOf", () => {
    expect(pickCapOf(plain)).toBeNull();
    expect(cappedOptionIds(plain, ["gem", "coin"]).size).toBe(0);
    expect(cappedToggle(plain, ["gem"], "coin", 3)).toEqual(["gem", "coin"]);
    expect(pickCapNoteOf(plain, "en")).toBeNull();
  });

  it("offers every card until the cap is reached, then disables the rest of the capped set", () => {
    const choice = capped(1);
    expect(cappedOptionIds(choice, []).size).toBe(0);
    expect(cappedOptionIds(choice, ["dud"]).size).toBe(0);
    expect([...cappedOptionIds(choice, ["dud", "gem"])].sort()).toEqual(["coin", "ring"]);
  });

  it("refuses a tap that adds a capped card past the cap, but lets a pick be taken back or an uncapped card added", () => {
    const choice = capped(1);
    expect(cappedToggle(choice, ["gem"], "coin", 3)).toEqual(["gem"]);
    expect(cappedToggle(choice, ["gem"], "gem", 3)).toEqual([]);
    expect(cappedToggle(choice, ["gem"], "dud", 3)).toEqual(["gem", "dud"]);
    // With room for one pick a tap swaps, which keeps the count at the cap.
    expect(cappedToggle(choice, ["gem"], "coin", 1)).toEqual(["coin"]);
  });

  it("says why under the prompt, in English and Spanish", () => {
    expect(pickCapNoteOf(capped(1), "en")).toContain("at most 1");
    expect(pickCapNoteOf(capped(2), "en")).toContain("at most 2");
    expect(pickCapNoteOf(capped(2), "es")).toContain("como máximo 2");
  });

  it("a wrapped note moves the list down by its extra lines only", () => {
    expect(wrappedNoteExtra(14, 1)).toBe(0);
    expect(wrappedNoteExtra(28, 2)).toBe(14);
    expect(wrappedNoteExtra(42, 3)).toBe(28);
  });
});
