import { describe, expect, it } from "vitest";
import { attachmentEdgesLayout, EDGE_MIN_STEP } from "./attachment-edges.js";
import { villainPeek, type VillainPeekInput } from "./villain-peek.js";

const SPOT = { x: 300, y: 70, width: 200, height: 286 };
const ZONE = { x: 512, y: 70, width: 700, height: 286 };
const input = (over: Partial<VillainPeekInput> = {}): VillainPeekInput => ({
  spot: SPOT,
  zone: ZONE,
  attached: 3,
  minions: 1,
  otherVillains: 0,
  environments: 0,
  ...over,
});
const cardOf = (spot: typeof SPOT) => ({ ...spot, x: spot.x + spot.width - 200, width: 200 });

describe("the villain's attachments peeking out beside him", () => {
  it("moves his card right by the edges' width, without shrinking it, and takes that from the minions' zone", () => {
    const peek = villainPeek(input())!;
    const shift = peek.spot.width - SPOT.width;
    expect(shift).toBeGreaterThan(0);
    expect(peek.spot.x).toBe(SPOT.x);
    expect(peek.zone).toEqual({ ...ZONE, x: ZONE.x + shift, width: ZONE.width - shift });
    const card = cardOf(peek.spot);
    expect(peek.room.x + peek.room.width).toBe(card.x);
    expect(attachmentEdgesLayout(card, peek.room, 3)!.more).toBeNull();
    expect(attachmentEdgesLayout(card, peek.room, 3)!.side).toBe("left");
  });

  it("takes it from a zone on his left too, on a mat turned round, where his card stays", () => {
    const zone = { x: 0, y: 70, width: 290, height: 286 };
    const peek = villainPeek(input({ zone, minions: 0 }))!;
    const shift = peek.spot.width - SPOT.width;
    expect(cardOf(peek.spot).x).toBe(cardOf(SPOT).x);
    expect(peek.zone).toEqual({ ...zone, width: zone.width - shift });
  });

  it("shows as many edges as fit and counts the rest", () => {
    const peek = villainPeek(input({ attached: 12, zone: { ...ZONE, width: 260 }, minions: 1 }))!;
    const fits = attachmentEdgesLayout(cardOf(peek.spot), peek.room, 12)!;
    expect(fits.edges.length).toBeLessThan(12);
    expect(fits.more).not.toBeNull();
    expect(peek.zone.width).toBeGreaterThanOrEqual(Math.round(200 * 0.82));
  });

  it("keeps one or two minions at full size, and a crowd at the width each is still read at", () => {
    const zone = { ...ZONE, width: 500 };
    expect(villainPeek(input({ zone, minions: 2 }))!.zone.width).toBeGreaterThanOrEqual(2 * 172);
    const crowd = villainPeek(input({ zone, minions: 4 }))!;
    expect(crowd.zone.width).toBeGreaterThanOrEqual(4 * 104);
    expect(crowd.zone.width).toBeLessThan(zone.width);
  });

  it("leaves the badge where the minions can spare no edge, or nothing is attached", () => {
    const tight = input({ zone: { ...ZONE, width: 180 + EDGE_MIN_STEP - 10 }, minions: 1 });
    expect(villainPeek(tight)).toBeNull();
    expect(villainPeek(input({ attached: 0 }))).toBeNull();
    // Room for the count alone is no edge: the badge fans them all out instead.
    const narrow = input({ attached: 8, zone: { ...ZONE, width: 172 + EDGE_MIN_STEP + 4 }, minions: 1 });
    expect(villainPeek(narrow)).toBeNull();
  });
});
