import { CORE_STARTER_DECKS } from "@mc/content";
import { describe, expect, it } from "vitest";
import { validatePackDeck } from "./deck-check.js";
import { tinyPack } from "./fixtures/load.js";

const pack = await tinyPack();

describe("validatePackDeck: the deck builder's check over the pool with the pack", () => {
  it("passes a legal deck and names the problems of an illegal one", () => {
    const precon = CORE_STARTER_DECKS[0]!;
    expect(validatePackDeck(pack, precon)).toEqual({ ok: true });
    const otherAspect = precon.aspects[0] === "justice" ? "aggression" : "justice";
    const offAspect = validatePackDeck(pack, { ...precon, aspects: [otherAspect] });
    expect(offAspect.ok).toBe(false);
    if (!offAspect.ok) expect(offAspect.problems.length).toBeGreaterThan(0);
  });

  it("an unknown pack deck id is an error", () => {
    expect(() => validatePackDeck(pack, "no-such-deck")).toThrow(/no deck/);
  });
});
