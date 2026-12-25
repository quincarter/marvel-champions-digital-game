import { describe, expect, it } from "vitest";
import {
  FLUSH_UNITS,
  keeperGreetingOf,
  keeperReactionOf,
  type KeeperGreetingInput,
  type KeeperSeat,
} from "./market-keeper.js";

const groot: KeeperSeat = {
  seatNumber: 1,
  hero: "Groot",
  unitsBefore: 4,
  units: 4,
  lastBought: null,
  holds: ["a"],
  lost: null,
};
const rocket: KeeperSeat = {
  seatNumber: 2,
  hero: "Rocket Raccoon",
  unitsBefore: 3,
  units: 3,
  lastBought: null,
  holds: ["b"],
  lost: null,
};

const input: KeeperGreetingInput = { seats: [groot, rocket], activeSeatNumber: 1, firstVisit: false, lostAtMuseum: [] };
const empty = { unitsBefore: 0, units: 0 };

describe("keeperGreetingOf", () => {
  it("speaks of the card the museum took before anything else, with its one owner", () => {
    const seats = [{ ...groot, ...empty }, rocket];
    const line = keeperGreetingOf({ ...input, seats, firstVisit: true, lostAtMuseum: ["b", "a"] });
    expect(line).toEqual({ kind: "lost", hero: "Groot", cardId: "a" });
    expect(keeperGreetingOf({ ...input, lostAtMuseum: ["b"] })).toEqual({
      kind: "lost",
      hero: "Rocket Raccoon",
      cardId: "b",
    });
    expect(keeperGreetingOf({ ...input, lostAtMuseum: ["z"] })).toEqual({ kind: "lost", hero: null, cardId: "z" });
    const both = [groot, { ...rocket, holds: ["a"] }];
    expect(keeperGreetingOf({ ...input, seats: both, lostAtMuseum: ["a"] })).toEqual({
      kind: "lost",
      hero: null,
      cardId: "a",
    });
  });

  it("then of whoever came with nothing, though another seat is shopping", () => {
    expect(keeperGreetingOf({ ...input, firstVisit: true, seats: [groot, { ...rocket, ...empty }] })).toEqual({
      kind: "broke",
      hero: "Rocket Raccoon",
    });
  });

  it("never calls a hero broke for having spent their units, or for carrying too little", () => {
    for (const units of [0, 1])
      expect(keeperGreetingOf({ ...input, seats: [{ ...groot, units }] })).toEqual({ kind: "back", hero: "Groot" });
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
  });

  it("calls two heroes flush only at three units each", () => {
    expect(keeperGreetingOf(input)).toEqual({ kind: "several", hero: "Groot", other: "Rocket Raccoon" });
    for (const seats of [
      [groot, { ...rocket, units: FLUSH_UNITS - 1 }],
      [{ ...groot, units: FLUSH_UNITS - 1 }, rocket],
      [groot],
    ])
      expect(keeperGreetingOf({ ...input, seats })).toEqual({ kind: "back", hero: "Groot" });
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
