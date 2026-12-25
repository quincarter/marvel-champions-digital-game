import { describe, expect, it } from "vitest";
import { keeperGreetingOf, keeperReactionOf, type KeeperGreetingInput, type KeeperSeat } from "./market-keeper.js";

const groot: KeeperSeat = { seatNumber: 1, hero: "Groot", units: 4, lastBought: null };
const rocket: KeeperSeat = { seatNumber: 2, hero: "Rocket Raccoon", units: 3, lastBought: null };

const input: KeeperGreetingInput = {
  seats: [groot, rocket],
  activeSeatNumber: 1,
  firstVisit: false,
  lostAtMuseum: [],
  cheapest: 1,
};

describe("keeperGreetingOf", () => {
  it("speaks of the card the museum took before anything else", () => {
    const line = keeperGreetingOf({
      ...input,
      firstVisit: true,
      lostAtMuseum: ["a", "b"],
      seats: [{ ...groot, units: 0 }],
    });
    expect(line).toEqual({ kind: "lost", hero: "Groot", cardId: "b" });
  });

  it("then of whoever can afford nothing, though another seat is shopping", () => {
    expect(keeperGreetingOf({ ...input, firstVisit: true, seats: [groot, { ...rocket, units: 0 }] })).toEqual({
      kind: "broke",
      hero: "Rocket Raccoon",
    });
  });

  it("greets the first visit by the shopping hero's name", () => {
    expect(keeperGreetingOf({ ...input, firstVisit: true, activeSeatNumber: 2 })).toEqual({
      kind: "first",
      hero: "Rocket Raccoon",
    });
  });

  it("remembers what a hero bought, the shopping one first", () => {
    const seats = [
      { ...groot, lastBought: "a" },
      { ...rocket, lastBought: "b" },
    ];
    expect(keeperGreetingOf({ ...input, seats })).toEqual({ kind: "bought", hero: "Groot", cardId: "a" });
    expect(keeperGreetingOf({ ...input, seats, activeSeatNumber: 2 })).toEqual({
      kind: "bought",
      hero: "Rocket Raccoon",
      cardId: "b",
    });
    expect(keeperGreetingOf({ ...input, seats: [groot, { ...rocket, lastBought: "b" }] })).toEqual({
      kind: "bought",
      hero: "Rocket Raccoon",
      cardId: "b",
    });
  });

  it("names two heroes when both have money, and welcomes a lone one back", () => {
    expect(keeperGreetingOf(input)).toEqual({ kind: "several", hero: "Groot", other: "Rocket Raccoon" });
    expect(keeperGreetingOf({ ...input, seats: [groot] })).toEqual({ kind: "back", hero: "Groot" });
  });

  it("calls nobody broke at a sold-out stall, and says nothing with nobody there", () => {
    expect(keeperGreetingOf({ ...input, cheapest: null, seats: [{ ...groot, units: 0 }] })).toEqual({
      kind: "back",
      hero: "Groot",
    });
    expect(keeperGreetingOf({ ...input, seats: [] })).toBeNull();
  });
});

describe("keeperReactionOf", () => {
  const prices = [1, 2, 3, 4, 5, 6, 7];
  const add = { added: { cardId: "a", price: 2 }, cartSize: 1, left: 2, prices };

  it("marks an emptied wallet over everything else", () => {
    expect(keeperReactionOf({ ...add, added: { cardId: "a", price: 7 }, left: 0 })).toEqual({
      kind: "cleanedOut",
    });
  });

  it("marks a card from the three highest prices", () => {
    expect(keeperReactionOf({ ...add, added: { cardId: "a", price: 5 }, cartSize: 2 })).toEqual({
      kind: "topShelf",
      cardId: "a",
    });
  });

  it("marks the first pick, and lets the rest go by", () => {
    expect(keeperReactionOf(add)).toEqual({ kind: "firstPick" });
    expect(keeperReactionOf({ ...add, cartSize: 2 })).toBeNull();
  });
});
