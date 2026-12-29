import type { GameState, InstanceId, PendingChoice, PlayerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  heldBlockedOf,
  heldEnough,
  heldConfirmLabelOf,
  heldForAsker,
  heldHereOf,
  heldKindOf,
  heldLeastOf,
  heldPickLinesOf,
  heldTitleOf,
  withinTotal,
} from "./held-pick.js";

const id = (value: string): InstanceId => value as InstanceId;
const hand = ["a", "b", "c", "d"].map(id);
const offered = new Map(hand.slice(0, 3).map((card) => [card, String(card)]));

const choice = (patch: Partial<PendingChoice>): PendingChoice =>
  ({
    prompt: { kind: "chooseCards", slot: "x", ownHand: true },
    minSelections: 0,
    maxSelections: 3,
    options: [...offered].map(([instanceId, optionId]) => ({
      optionId,
      label: "",
      ref: { kind: "card", instanceId },
    })),
    ...patch,
  }) as PendingChoice;

const total = choice({
  prompt: {
    kind: "chooseCards",
    slot: "x",
    ownHand: true,
    maxTotal: { of: "printedCost", atMost: 4, values: { a: 3, b: 2, c: 1 } },
  },
});

describe("the questions a hand held large takes", () => {
  it("are the discard, a discard that pays a cost and a pick from one's own hand", () => {
    expect(heldKindOf({ kind: "discardDownToHandSize", handSize: 6 })).toBe("discard");
    expect(heldKindOf(choice({}).prompt)).toBe("cards");
    expect(heldKindOf({ kind: "chooseCards", slot: "x" })).toBeNull();
    const cost = { kind: "chooseCostCards", instanceId: id("s"), abilityId: "x" as never, slot: "discard" } as const;
    expect(heldKindOf({ ...cost, mode: "discardFromHand" })).toBe("discardPick");
    expect(heldKindOf({ ...cost, mode: "exhaust" })).toBeNull();
  });
});

describe("what the commit button says", () => {
  it("names what it does, with how many are picked", () => {
    expect([heldConfirmLabelOf("cards", 0), heldConfirmLabelOf("cards", 2)]).toEqual(["Pick", "Pick 2"]);
    expect([heldConfirmLabelOf("discardPick", 0), heldConfirmLabelOf("discardPick", 1)]).toEqual([
      "Discard",
      "Discard 1",
    ]);
    expect(heldConfirmLabelOf("discard", 3)).toBe("Discard 3");
  });
});

describe("what a press cannot add", () => {
  it("greys a card the question does not offer", () => {
    expect([...heldBlockedOf(choice({}), offered, [], hand)]).toEqual([["d", "CAN'T PICK"]]);
  });

  it("greys what would take the total over its limit, and lets a picked card be taken back", () => {
    expect([...heldBlockedOf(total, offered, ["a"], hand)]).toEqual([
      ["b", "OVER LIMIT"],
      ["d", "CAN'T PICK"],
    ]);
    expect(withinTotal(total, ["a", "c"])).toBe(true);
    expect(withinTotal(total, ["a", "b"])).toBe(false);
  });

  it("lets a single pick swap, whatever the picked card costs", () => {
    expect([...heldBlockedOf({ ...total, maxSelections: 1 }, offered, ["a"], hand).keys()]).toEqual(["d"]);
  });

  it("greys the rest of a discard's cap", () => {
    const capped = choice({
      prompt: {
        kind: "chooseCostCards",
        instanceId: id("s"),
        abilityId: "x" as never,
        slot: "discard",
        mode: "discardFromHand",
        atMostOf: { cards: [id("a"), id("b")], atMost: 1 },
      },
    });
    expect([...heldBlockedOf(capped, offered, ["a"], hand).keys()]).toEqual(["b", "d"]);
  });
});

describe("the count the panel says", () => {
  it("counts down what is owed", () => {
    const exactly = choice({ minSelections: 2, maxSelections: 2 });
    expect(heldPickLinesOf(exactly, [])).toEqual(["2 more to pick"]);
    expect(heldPickLinesOf(exactly, ["a", "b"])).toEqual(["that is enough to go on", "take one back to pick another"]);
  });

  it("says how many of the most are picked, and how to change a full pick", () => {
    expect(heldPickLinesOf(choice({ maxSelections: 2 }), ["a"])).toEqual(["1 of 2 picked"]);
    expect(heldPickLinesOf(choice({ maxSelections: 2 }), ["a", "b"])).toEqual([
      "2 of 2 picked",
      "take one back to pick another",
    ]);
  });

  it("says the total against its limit", () => {
    expect(heldPickLinesOf(total, ["a"])).toContain("printed cost 3 of 4");
  });
});

describe("a discard an effect asks", () => {
  const thrown = { kind: "chooseTarget", slot: "discard", abilityId: null, purpose: "discard", ownHand: true } as const;
  const at = (phase: string, controllerId: string | null): GameState =>
    ({ step: { phase }, instances: { s: { controllerId } } }) as unknown as GameState;
  const asked = { prompt: thrown, playerId: "p1" as PlayerId };

  it("is held large, and titled and buttoned as a discard", () => {
    expect(heldKindOf(thrown)).toBe("discardPick");
    expect(heldKindOf({ kind: "chooseCards", slot: "x", ownHand: true, purpose: "discard" })).toBe("discardPick");
    expect(heldKindOf({ kind: "chooseTarget", slot: "victim", abilityId: null })).toBeNull();
    const exactly = (n: number) => choice({ prompt: thrown, minSelections: n, maxSelections: n });
    expect([heldTitleOf(exactly(1)), heldTitleOf(exactly(2))]).toEqual([
      "Pick 1 card to discard",
      "Pick 2 cards to discard",
    ]);
    expect(heldTitleOf(choice({ prompt: thrown }))).toBe("Discard cards from your hand");
    expect(heldTitleOf(choice({ prompt: thrown, maxSelections: 1 }))).toBe("You may discard a card from your hand");
    expect(heldTitleOf(choice({ prompt: thrown, minSelections: 1 }))).toBe("Pick 1–3 cards to discard");
    expect(heldTitleOf(choice({}))).toBeNull();
  });

  it("is left to the popup in the villain phase, or when another player's card asks", () => {
    expect(heldForAsker(at("player", "p1"), asked, id("s"))).toBe(true);
    expect(heldForAsker(at("player", null), asked, id("s"))).toBe(true);
    expect(heldForAsker(at("player", "p2"), asked, id("s"))).toBe(false);
    expect(heldForAsker(at("villain", "p1"), asked, id("s"))).toBe(false);
  });

  it("is judged the same when it is asked as a pick of cards, and a pick kept is no discard", () => {
    const prompt = { kind: "chooseCards", slot: "x", ownHand: true, purpose: "discard" } as const;
    expect(heldForAsker(at("villain", "p1"), { ...asked, prompt }, id("s"))).toBe(false);
    expect(heldForAsker(at("player", "p2"), { ...asked, prompt }, id("s"))).toBe(false);
    expect(heldForAsker(at("villain", "p2"), { ...asked, prompt: choice({}).prompt }, id("s"))).toBe(true);
  });

  it("keeps the popup for a cost another player's card asks, and lifts for one's own in any phase", () => {
    const prompt = {
      kind: "chooseCostCards",
      instanceId: id("s"),
      abilityId: "x" as never,
      slot: "discard",
      mode: "discardFromHand",
    } as const;
    expect(heldForAsker(at("player", "p2"), { ...asked, prompt }, null)).toBe(false);
    expect(heldForAsker(at("villain", "p1"), { ...asked, prompt }, null)).toBe(true);
    expect(heldForAsker(at("villain", null), { ...asked, prompt }, null)).toBe(true);
  });
});

describe("the fewest a confirm may send", () => {
  const cost = choice({
    prompt: {
      kind: "chooseCostCards",
      instanceId: id("s"),
      abilityId: "x" as never,
      slot: "discard",
      mode: "discardFromHand",
      atLeast: 2,
    },
    maxSelections: 2,
  });

  it("is a discard cost's own count, though the engine lets fewer back out", () => {
    expect(heldLeastOf(cost)).toBe(2);
    expect([0, 1, 2].map((picked) => heldEnough(cost, picked))).toEqual([false, false, true]);
    // Never a confirm of nothing, where the engine would take one.
    expect(heldEnough(choice({}), 0)).toBe(false);
    expect(heldPickLinesOf(cost, ["a"])).toEqual(["1 more to pick"]);
  });

  it("lets a single pick swap under a cap of one", () => {
    const capped = choice({
      prompt: { ...(cost.prompt as object), atLeast: 1, atMostOf: { cards: hand, atMost: 1 } } as never,
      maxSelections: 1,
    });
    expect([...heldBlockedOf(capped, offered, ["a"], hand).keys()]).toEqual(["d"]);
  });
});

describe("whether the hand is held for a question", () => {
  const state = { step: { phase: "player" }, instances: { s: { controllerId: "p1" } } } as unknown as GameState;
  const asked = (prompt: PendingChoice["prompt"]) => choice({ prompt, playerId: "p1" as PlayerId });
  const source = "s" as InstanceId;

  it("is for a pick from one's own hand", () => {
    expect(heldHereOf(state, asked(choice({}).prompt), source)).toBe("cards");
  });

  it("is not for a discard that any player's hand may pay, so no words say it comes from yours", () => {
    const anyHand = { kind: "chooseTarget", slot: "d", abilityId: null, purpose: "discard" } as const;
    expect(heldHereOf(state, asked(anyHand), source)).toBeNull();
  });

  it("is not for a discard another player's card asks", () => {
    const thrown = { kind: "chooseTarget", slot: "d", abilityId: null, purpose: "discard", ownHand: true } as const;
    expect(heldHereOf(state, choice({ prompt: thrown, playerId: "p2" as PlayerId }), source)).toBeNull();
  });
});
