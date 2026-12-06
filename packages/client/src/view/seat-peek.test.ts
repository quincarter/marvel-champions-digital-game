import { describe, expect, it } from "vitest";
import type { PlayerId } from "@mc/engine";
import { padPickBinding } from "./pick-assign.js";
import {
  perilHidesHand,
  seatActSlot,
  seatIndexOfSlot,
  seatPeekChips,
  seatPeekLabel,
  seatPeekQuestionPrefix,
  seatPeekSlot,
  seatShortcutAllowed,
  seatShortcutOfPad,
} from "./seat-peek.js";

const seats = (count: number) => ({
  players: Array.from({ length: count }, (_unused, index) => ({ playerId: `p${index + 1}` as PlayerId })),
});
const names: Record<string, string> = { p1: "Iron Man", p2: "Captain Marvel", p3: "Spider-Man", p4: "Black Panther" };
const nameOf = (id: PlayerId): string => names[id] ?? id;

describe("the seat combos: LB + a face button by seat order", () => {
  it("seat 1 to 4 wear LB + A, B, X, Y; a fifth wears nothing", () => {
    const faces = [0, 1, 2, 3].map((index) => padPickBinding(seatPeekSlot(index)!));
    expect(faces.map((binding) => binding?.modifier)).toEqual(["lb", "lb", "lb", "lb"]);
    expect(faces.map((binding) => binding?.index)).toEqual([0, 1, 2, 3]);
    expect(seatPeekSlot(4)).toBeNull();
    expect(seatPeekSlot(-1)).toBeNull();
  });

  it("reads a slot back to its seat, and no other slot as a seat", () => {
    for (const index of [0, 1, 2, 3]) expect(seatIndexOfSlot(seatPeekSlot(index))).toBe(index);
    expect(seatIndexOfSlot(0)).toBeNull();
    expect(seatIndexOfSlot(null)).toBeNull();
  });
});

describe("the rail's Act combos: RB + a face button by seat order (#1079)", () => {
  it("seat 1 to 4 wear RB + A, B, X, Y beside View's LB; a fifth wears nothing", () => {
    expect([0, 1, 2, 3].map((seat) => padPickBinding(seatActSlot(seat)!))).toEqual(
      [0, 1, 2, 3].map((index) => ({ modifier: "rb", index })),
    );
    expect(seatActSlot(4)).toBeNull();
    expect(seatActSlot(-1)).toBeNull();
    // Never one of View's slots, so one press never means both.
    expect([0, 1, 2, 3].some((seat) => seatActSlot(seat) === seatPeekSlot(seat))).toBe(false);
    expect(seatIndexOfSlot(seatActSlot(0))).toBeNull();
  });
});

describe("the rail shortcuts' one rule for pad and keyboard (#1079 review)", () => {
  it("reads LB as View and RB as Act, by the face button's seat (after any Nintendo swap)", () => {
    expect(seatShortcutOfPad("lb", 1)).toEqual({ kind: "view", seat: 1 });
    expect(seatShortcutOfPad("rb", 3)).toEqual({ kind: "act", seat: 3 });
    expect(seatShortcutOfPad("rb", 8)).toBeNull();
  });

  it("gives an open direct pick the press, and keeps a replay to View", () => {
    const view = { kind: "view", seat: 1 } as const;
    const act = { kind: "act", seat: 1 } as const;
    expect(seatShortcutAllowed(act, { pickOpen: false, replay: false })).toBe(true);
    expect(seatShortcutAllowed(act, { pickOpen: true, replay: false })).toBe(false);
    expect(seatShortcutAllowed(view, { pickOpen: true, replay: false })).toBe(false);
    expect(seatShortcutAllowed(view, { pickOpen: false, replay: true })).toBe(true);
    expect(seatShortcutAllowed(act, { pickOpen: false, replay: true })).toBe(false);
  });
});

describe("seatPeekChips", () => {
  it("offers nothing in a one-seat game", () => {
    expect(seatPeekChips(seats(1), "p1" as PlayerId, "p1" as PlayerId, nameOf)).toEqual([]);
  });

  it("lists every seat in order, marks the one shown and the one deciding", () => {
    const chips = seatPeekChips(seats(3), "p2" as PlayerId, "p1" as PlayerId, nameOf);
    expect(chips.map((chip) => chip.name)).toEqual(["Iron Man", "Captain Marvel", "Spider-Man"]);
    expect(chips.map((chip) => chip.viewing)).toEqual([false, true, false]);
    expect(chips.map((chip) => chip.home)).toEqual([true, false, false]);
    expect(chips.map((chip) => chip.slot)).toEqual([0, 1, 2].map(seatPeekSlot));
    expect(seatPeekLabel(chips[0]!)).toBe("Iron Man ★");
    expect(seatPeekLabel(chips[1]!)).toBe("Captain Marvel");
  });

  it("the banner names whose side the table is on only while it is a teammate's", () => {
    expect(seatPeekQuestionPrefix(null)).toBe("Your decision");
    expect(seatPeekQuestionPrefix("Spider-Man")).toBe("Looking at Spider-Man · your decision");
  });
});

describe("perilHidesHand (#1237)", () => {
  const p1 = "p1" as PlayerId;
  const p2 = "p2" as PlayerId;
  it("hides every other seat's hand while a Peril decision is open, never the deciding seat's", () => {
    const game = { pendingChoice: { playerId: p1, soleDecider: true } };
    expect(perilHidesHand(game, p2)).toBe(true);
    expect(perilHidesHand(game, p1)).toBe(false);
  });
  it("hides nothing on a device that does not decide (a room's other seat reads its own hand)", () => {
    const game = { pendingChoice: { playerId: p1, soleDecider: true } };
    expect(perilHidesHand(game, p2, () => false)).toBe(false);
    expect(perilHidesHand(game, p2, (decider) => decider === p1)).toBe(true);
  });
  it("hides nothing for a decision without Peril, or with no decision open", () => {
    expect(perilHidesHand({ pendingChoice: { playerId: p1, soleDecider: false } }, p2)).toBe(false);
    expect(perilHidesHand({ pendingChoice: null }, p2)).toBe(false);
    expect(perilHidesHand(null, p2)).toBe(false);
  });
});
