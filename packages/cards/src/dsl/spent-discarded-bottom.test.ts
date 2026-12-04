/**
 * Issue #1176's DSL: `on.playerCardDiscardedFromPlay({ by: "you" })` (The Silver Surfboard, `silver-surfer-dh`),
 * `on.cardSpentFromHand` and `on.cardDiscardedFromHand({ how: "handSize" })` (Mister Fantastic's Flexibility,
 * `mister-fantastic-dh`), and `zone(..., { bottom })` (Atlantis, `namor-ody`). The engine's
 * `discarded-by-you.test.ts`, `card-spent-from-hand.test.ts` and `zone-bottom.test.ts` drive them.
 */

import { describe, expect, it } from "vitest";
import { on } from "./abilities.js";
import { zone } from "./effects.js";
import { query, you } from "./values.js";

describe("issue #1176 DSL", () => {
  it("by: 'you' is the discardedByYou pattern field, with no card side", () => {
    expect(on.playerCardDiscardedFromPlay({ who: "self", by: "you" })).toEqual({
      on: "cardLeavesPlay",
      selfIs: "target",
      eventIs: { to: "discard" },
      discardedByYou: true,
    });
    expect(on.playerCardDiscardedFromPlay({ by: "encounterCard" })).toEqual({
      on: "cardLeavesPlay",
      eventIs: { to: "discard", by: "encounterCard" },
    });
  });

  it("cardSpentFromHand names the spent card as its target, and yours the spender", () => {
    expect(on.cardSpentFromHand({ card: query([], { name: "Power" }), yours: true })).toEqual({
      on: "cardSpentFromHand",
      playerIs: "controller",
      targetIs: { name: "Power" },
    });
    expect(on.cardSpentFromHand()).toEqual({ on: "cardSpentFromHand" });
  });

  it("cardDiscardedFromHand takes a list of hows, handSize among them", () => {
    expect(on.cardDiscardedFromHand({ how: ["effect", "cost", "handSize"] })).toEqual({
      on: "cardDiscardedFromHand",
      eventIs: { how: ["effect", "cost", "handSize"] },
    });
  });

  it("zone bottom is an amount", () => {
    expect(zone("discard", you, { bottom: 4 })).toEqual({
      kind: "zone",
      zone: "discard",
      player: you,
      bottom: { kind: "const", value: 4 },
    });
  });
});
