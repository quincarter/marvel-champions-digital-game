import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CampaignChoiceAnswer } from "@mc/engine";
import type { MarketView } from "../../../view/campaign-market-model.js";

// Every card id in these tests is a priced Market card of the unit cost its id says.
vi.mock("./catalog.js", () => ({ cardOf: (id: string) => ({ id, name: `Card ${id}` }) }));

import { greetKeeper, holdKeeper, keeperModelOf } from "./keeper-model.js";
import { greetedFaces, newMarketState, type MarketState } from "./state.js";

interface Seat {
  readonly hero: string;
  readonly before: number;
  readonly after?: number;
  readonly deck?: readonly string[];
  readonly grants?: readonly string[];
  readonly bought?: readonly string[];
}

const groot: Seat = { hero: "Groot", before: 4 };
const rocket: Seat = { hero: "Rocket", before: 4 };

function setup(seats: readonly Seat[], collection: readonly string[] = [], campaignId = "gmw") {
  const state = newMarketState({ runId: "r", answers: [] as CampaignChoiceAnswer[] });
  state.record = {
    id: "r",
    campaignId,
    shared: { collection: { kind: "cardList", cardIds: collection } },
    seats: seats.map((seat, index) => ({
      seatNumber: index + 1,
      deck: { cards: (seat.deck ?? []).map((cardId) => ({ cardId, quantity: 1 })) },
      grants: (seat.grants ?? []).map((cardId) => ({ cardId })),
      fields: seat.bought ? { marketCards: { kind: "cardList", cardIds: seat.bought } } : {},
    })),
  } as never;
  const view = (active = 1): MarketView =>
    ({
      activeSeatNumber: active,
      wallets: seats.map((seat, index) => ({
        seatNumber: index + 1,
        heroName: seat.hero,
        before: seat.before,
        after: seat.after ?? seat.before,
        active: index + 1 === active,
      })),
    }) as unknown as MarketView;
  return { state, view };
}

const first = { number: 1, previousNodeId: "brotherhood-of-badoon" };
const museum = { number: 2, previousNodeId: "infiltrate-the-museum" };
const later = { number: 3, previousNodeId: "escape-the-museum" };

/** A draw of the stall: the greeting is chosen, then the model is built. */
const draw = (state: MarketState, view: MarketView, issue = later) => {
  greetKeeper(state, view, issue);
  return keeperModelOf(state, view, { issue, reducedMotion: false, stallArt: null });
};
const say = (state: MarketState, view: MarketView, issue = later) => draw(state, view, issue)?.text;

/** The log's own record of who lost what, a list per seat in seat order. */
function recordLost(state: MarketState, ...lost: (readonly string[])[]): void {
  state.record!.seats.forEach((seat, index) => {
    (seat.fields as Record<string, unknown>).collectionOwned = { kind: "cardList", cardIds: lost[index] ?? [] };
  });
}

beforeEach(() => greetedFaces.clear());

describe("keeperModelOf", () => {
  it("speaks of the Collection's card only on the visit straight from the museum", () => {
    const { state, view } = setup([{ ...groot, deck: ["a"] }], ["a"]);
    expect(say(state, view(), museum)).toBe("Word is Card a never left the museum. Tough break, Groot.");
    const after = setup([{ ...groot, deck: ["a"] }], ["a"]);
    expect(say(after.state, after.view(), later)).toBe("Back again, Groot. I dusted off the good stuff.");
  });

  it("names the card's one owner, the shopper's own card first", () => {
    const seats = [
      { ...groot, deck: ["a"] },
      { ...rocket, grants: ["b"] },
    ];
    const one = setup(seats, ["a", "b"]);
    expect(say(one.state, one.view(1), museum)).toBe("Word is Card a never left the museum. Tough break, Groot.");
    const two = setup(seats, ["b", "a"]);
    expect(say(two.state, two.view(2), museum)).toBe("Word is Card b never left the museum. Tough break, Rocket.");
    const others = setup(seats, ["b"]);
    expect(say(others.state, others.view(1), museum)).toBe(
      "Word is Card b never left the museum. Tough break, Rocket.",
    );
  });

  it("names nobody for a card with no owner, or two", () => {
    const unknown = setup([groot, rocket], ["z"]);
    expect(say(unknown.state, unknown.view(), museum)).toBe("Word is Card z never left the museum.");
    const shared = setup(
      [
        { ...groot, deck: ["a"] },
        { ...rocket, deck: ["a"] },
      ],
      ["a"],
    );
    expect(say(shared.state, shared.view(), museum)).toBe("Word is Card a never left the museum.");
  });

  it("reads who lost the card from the log, even when two decks hold it", () => {
    const seats = [
      { ...groot, deck: ["a"] },
      { ...rocket, deck: ["a"] },
    ];
    const one = setup(seats, ["a"]);
    recordLost(one.state, [], ["a"]);
    expect(say(one.state, one.view(1), museum)).toBe("Word is Card a never left the museum. Tough break, Rocket.");
    const both = setup(seats, ["a", "a"]);
    recordLost(both.state, ["a"], ["a"]);
    expect(say(both.state, both.view(2), museum)).toBe("Word is Card a never left the museum. Tough break, Rocket.");
    const nobody = setup(seats, ["a"]);
    recordLost(nobody.state, [], []);
    expect(say(nobody.state, nobody.view(1), museum)).toBe("Word is Card a never left the museum.");
  });

  it("builds the model without changing anything", () => {
    const { state, view } = setup([groot]);
    const before = JSON.stringify(state);
    expect(keeperModelOf(state, view(), { issue: first, reducedMotion: false, stallArt: null })).toBeNull();
    expect(JSON.stringify(state)).toBe(before);
    expect(greetedFaces.size).toBe(0);
    greetKeeper(state, view(), first);
    expect(greetedFaces.size).toBe(1);
  });

  it("does not mock a first shopper who has just spent everything", () => {
    const { state, view } = setup([{ ...groot, after: 0 }, rocket]);
    expect(say(state, view(2))).toBe("Back again, Rocket. I dusted off the good stuff.");
    const broke = setup([{ ...groot, before: 0 }, rocket]);
    expect(say(broke.state, broke.view(2))).toBe("Empty pockets, Groot? Looking is still free.");
  });

  it("calls two heroes flush only with three units each, after what they bought today", () => {
    const flush = setup([groot, { ...rocket, after: 3 }]);
    expect(say(flush.state, flush.view())).toContain("Groot and Rocket, both flush");
    const spent = setup([groot, { ...rocket, after: 2 }]);
    expect(say(spent.state, spent.view())).toContain("Back again, Groot");
  });

  it("welcomes each new face once for the run", () => {
    const { state, view } = setup([groot, rocket]);
    expect(say(state, view(1), first)).toContain("New face! Groot");
    expect(say(state, view(2), first)).toContain("New face! Rocket");
    const back = setup([groot]);
    expect(say(back.state, back.view(), first)).toBe("Back again, Groot. I dusted off the good stuff.");
  });

  it("answers the cart while the card is in it, and goes back to the greeting when it comes out", () => {
    const { state, view } = setup([groot]);
    const greeting = say(state, view());
    state.cart = [{ cardId: "a", price: 1 }];
    state.keeper.reaction = { cart: ["a"], line: { kind: "firstPick" } };
    expect(say(state, view())).toBe("Good eye. No returns.");
    expect(draw(state, view())?.greeting).toBe(greeting);
    state.cart = [...state.cart, { cardId: "b", price: 1 }];
    expect(say(state, view())).toBe("Good eye. No returns.");
    state.cart = [{ cardId: "b", price: 1 }];
    expect(say(state, view())).toBe(greeting);
  });

  it("holds its line while Done works through the cart", () => {
    const { state, view } = setup([groot]);
    state.cart = [{ cardId: "a", price: 1 }];
    state.keeper.reaction = { cart: ["a"], line: { kind: "cleanedOut" } };
    expect(say(state, view())).toBe("Every last unit, Groot.");
    state.pending = { seatNumber: 1 } as never;
    holdKeeper(state);
    state.cart = [];
    state.busy = true;
    expect(say(state, view())).toBe("Every last unit, Groot.");
    state.busy = false;
    state.checkingOut = true;
    expect(say(state, view())).toBe("Every last unit, Groot.");
  });

  it("is nobody at a stall with no keeper", () => {
    const { state, view } = setup([groot], [], "mts");
    expect(keeperModelOf(state, view(), { issue: later, reducedMotion: false, stallArt: null })).toBeNull();
  });
});
