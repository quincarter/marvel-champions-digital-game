/** Cost words for `eachPlayer` (heroesOnly says "hero", #1218) and `giveStatuses` (#1217). */
import { describe, expect, test } from "vitest";
import type { AbilityCost } from "@mc/engine";
import { costPhrase, eachPlayerPhrase, fullCostPhrase } from "./ability-label.js";

describe("each-player cost words", () => {
  test("a heroes-only discard reads each hero, an open one each player", () => {
    expect(eachPlayerPhrase({ discardFromHand: 2, heroesOnly: true })).toBe("each hero discards 2 cards");
    expect(eachPlayerPhrase({ discardFromHand: 1 })).toBe("each player discards 1 card");
  });
});

describe("giveStatuses cost words", () => {
  const cost: AbilityCost = {
    giveStatuses: [
      { status: "stunned", to: { kind: "self" } },
      { status: "confused", to: { kind: "self" } },
    ],
  };
  test("names each status card given, and counts as worded", () => {
    expect(costPhrase(cost)).toBe("give stun and confuse");
    expect(fullCostPhrase(cost)).toBe("give stun and confuse");
  });
});
