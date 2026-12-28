import type { InstanceId, PendingChoice } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { heldBlockedOf, heldConfirmLabelOf, heldKindOf, heldPickLinesOf, withinTotal } from "./held-pick.js";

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
    expect(heldKindOf({ ...cost, mode: "discardFromHand" })).toBe("cost");
    expect(heldKindOf({ ...cost, mode: "exhaust" })).toBeNull();
  });
});

describe("what the commit button says", () => {
  it("names what it does, with how many are picked", () => {
    expect([heldConfirmLabelOf("cards", 0), heldConfirmLabelOf("cards", 2)]).toEqual(["Pick", "Pick 2"]);
    expect([heldConfirmLabelOf("cost", 0), heldConfirmLabelOf("cost", 1)]).toEqual(["Discard", "Discard 1"]);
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
    expect(heldPickLinesOf(exactly, ["a", "b"])).toEqual(["that is enough to go on"]);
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
