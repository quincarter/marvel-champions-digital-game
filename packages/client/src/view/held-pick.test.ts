import type { GameState, InstanceId, PendingChoice } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { inLanguage } from "../i18n/translate.js";
import { loadCardNames, resetCardNamesForTest } from "./card-names.js";
import { handAskOf } from "./held-ask.js";
import {
  heldBlockedOf,
  heldEnough,
  heldConfirmLabelOf,
  heldKindOf,
  heldLeastOf,
  heldPickLinesOf,
  heldTitleOf,
  loneDiscardOf,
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

describe("a discard that comes down to one card of the hand", () => {
  const mine = (...cards: string[]) =>
    ({
      players: [{ playerId: "p1", identity: { instanceId: id("hero") }, hand: cards.map(id) }],
      instances: {},
      cardPool: {},
    }) as unknown as GameState;
  const last = (patch: Partial<PendingChoice> = {}): PendingChoice =>
    choice({
      playerId: "p1" as never,
      prompt: { kind: "discardDownToHandSize", handSize: 5 },
      maxSelections: 1,
      options: [{ optionId: "a", label: "Backflip", ref: { kind: "card", instanceId: id("a") } }],
      ...patch,
    });
  const ownDiscard = { kind: "chooseCards", slot: "x", ownHand: true, purpose: "discard" } as const;

  it("is asked by the card's name, in either language", () => {
    expect(loneDiscardOf(mine("a"), last())).toEqual({ optionId: "a", title: "Discard Backflip?" });
    expect(loneDiscardOf(mine("a"), last({ prompt: ownDiscard }))?.optionId).toBe("a");
    expect(inLanguage("es", () => loneDiscardOf(mine("a"), last())?.title)).toBe("¿Descartar Backflip?");
  });

  it("names the card as its Spanish printing does", async () => {
    await loadCardNames("es", () => Promise.resolve({ "01003": "Voltereta hacia atrás" }));
    const state = {
      ...mine("a"),
      instances: { a: { cardId: "01003" } },
      cardPool: { "01003": { id: "01003", name: "Backflip" } },
    } as unknown as GameState;
    expect(inLanguage("es", () => loneDiscardOf(state, last())?.title)).toBe("¿Descartar Voltereta hacia atrás?");
    resetCardNamesForTest();
  });

  it("is a yes or no on the hand held large: Discard is ready with nothing picked, and nothing is counted", () => {
    const question = { optionIds: new Map([[id("a"), "a"]]), picked: new Set<InstanceId>() };
    const ask = handAskOf(mine("a"), last(), "discard", question, [], "Discard Backflip?");
    expect(ask).toMatchObject({
      title: "Discard Backflip?",
      peekTitle: "Discard Backflip?",
      count: "",
      confirm: { label: "Discard", enough: true },
    });
  });

  it("leaves every other question as it is", () => {
    const two = [...last().options, { optionId: "b", label: "", ref: { kind: "card", instanceId: id("b") } } as const];
    const others: [string, PendingChoice][] = [
      ["a second card", last({ options: two, maxSelections: 2 })],
      ["a forced discard", last({ minSelections: 1 })],
      ["a pick for something else", last({ prompt: { kind: "chooseCards", slot: "x", ownHand: true } })],
      ["another player's pick", last({ playerId: "p2" as never })],
      [
        "a cost, whose refusal backs out of the ability",
        last({
          prompt: {
            kind: "chooseCostCards",
            instanceId: id("s"),
            abilityId: "x" as never,
            slot: "discard",
            mode: "discardFromHand",
          },
        }),
      ],
      ["a cost an effect has the player pay", last({ prompt: { ...ownDiscard, cost: true } })],
      [
        "an additional cost to attack",
        last({
          prompt: {
            kind: "chooseTarget",
            slot: "discard",
            abilityId: null,
            purpose: "discard",
            cost: true,
            ownHand: true,
          },
        }),
      ],
      [
        "a card over the question's own limit",
        last({ prompt: { ...ownDiscard, maxTotal: { of: "printedCost", atMost: 1, values: { a: 3 } } } }),
      ],
    ];
    for (const [what, asked] of others) expect(loneDiscardOf(mine("a", "b"), asked), what).toBeNull();
    expect(loneDiscardOf(mine("b"), last()), "a card that is not in the hand").toBeNull();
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
