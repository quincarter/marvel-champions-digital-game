import { describe, expect, it } from "vitest";
import { besideOwner, gearPlaces, layGroup, SCHEME_ASPECT, schemesPlaces, type GroupShape } from "./card-group.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";

const shape = (count: number, over: Partial<GroupShape> = {}): GroupShape => ({
  count,
  front: 0,
  aspect: CARD_ASPECT,
  numbered: true,
  readable: 96,
  opened: false,
  ...over,
});
const tablet: Rect = { x: 560, y: 80, width: 475, height: 258 };
const desktop: Rect = { x: 836, y: 86, width: 444, height: 282 };

/** No card's own part is over another's, off the place, or too narrow for its number. */
function allSeen(area: Rect, { cards }: ReturnType<typeof layGroup>, least: number): void {
  for (const [at, { shown }] of cards.entries()) {
    expect(shown.width).toBeGreaterThanOrEqual(least);
    expect(shown.x).toBeGreaterThanOrEqual(area.x - 0.5);
    expect(shown.x + shown.width).toBeLessThanOrEqual(area.x + area.width + 0.5);
    for (const other of cards.slice(at + 1)) expect(rectsOverlap(shown, other.shown)).toBe(false);
  }
}

describe("a group at rest", () => {
  it("lies whole while its cards can be read, in two rows where that draws them larger", () => {
    expect(layGroup(tablet, shape(2)).mode).toBe("whole");
    const six = layGroup(desktop, shape(6));
    expect(six.mode).toBe("whole");
    expect(new Set(six.cards.map(({ rect }) => rect.y)).size).toBe(2);
  });

  it("is a stack past that, whichever card is in front: that one whole, and a strip of each other", () => {
    for (let front = 0; front < 6; front += 1) {
      const lie = layGroup(tablet, shape(6, { front }));
      expect(lie.mode).toBe("stack");
      expect(lie.cards.map(({ look }) => look === "whole")).toEqual([0, 1, 2, 3, 4, 5].map((at) => at === front));
      allSeen(tablet, lie, 42);
    }
  });

  it("keeps the front card whole and in its shape where there is less than its full width", () => {
    const area: Rect = { ...desktop, width: 390 };
    const lie = layGroup(area, shape(6, { stacked: true }));
    const front = lie.cards[0]!;
    expect([lie.mode, front.look]).toEqual(["stack", "whole"]);
    expect(front.rect.height).toBeLessThan(area.height);
    expect(front.rect.width / front.rect.height).toBeCloseTo(CARD_ASPECT, 1);
    allSeen(area, lie, 42);
  });

  it("is small tiles where not even the strips have room, every one of them in its place", () => {
    const narrow: Rect = { x: 0, y: 0, width: 130, height: 250 };
    const lie = layGroup(narrow, shape(6));
    expect(lie.mode).toBe("small");
    allSeen(narrow, lie, 40);
  });

  it("is a stack where whole cards fit once the player asked for one", () => {
    expect(layGroup(tablet, shape(2, { stacked: true })).mode).toBe("stack");
  });
});

describe("an opened group", () => {
  it("lies whole in a row where that is large enough, and otherwise fans out with the front card whole", () => {
    const wide: Rect = { x: 0, y: 0, width: 900, height: 230 };
    expect(layGroup(wide, shape(4, { opened: true, aspect: SCHEME_ASPECT, readable: 200 })).mode).toBe("whole");
    for (let front = 0; front < 6; front += 1) {
      const lie = layGroup(tablet, shape(6, { opened: true, front }));
      expect(lie.mode).toBe("fan");
      const ahead = lie.cards[front]!;
      expect(ahead.shown.width).toBeGreaterThanOrEqual(ahead.rect.width - 1);
      allSeen(tablet, lie, 30);
    }
  });

  it("draws every card larger than at rest", () => {
    const rest = layGroup(desktop, shape(10));
    const open = layGroup({ ...desktop, width: 760 }, shape(10, { opened: true }));
    expect(open.cards[0]!.rect.height).toBeGreaterThan(rest.cards[0]!.rect.height * 0.99);
    expect(open.cards[5]!.rect.width).toBeGreaterThan(100);
  });
});

describe("the places round a group", () => {
  it("puts the opened side schemes under a bar of the main one, and otherwise under or beside its card", () => {
    const area: Rect = { x: 0, y: 0, width: 740, height: 280 };
    const open = schemesPlaces(area, { mains: 1, sides: 4, sidesOpen: true, small: false });
    expect(open.mains[0]!.width).toBe(740);
    expect(open.sides!.y).toBeGreaterThan(open.mains[0]!.height);
    const beside = schemesPlaces(area, { mains: 1, sides: 4, sidesOpen: false, small: false });
    expect(beside.sides!.x).toBeGreaterThan(beside.mains[0]!.width);
    const under = schemesPlaces({ ...area, width: 300 }, { mains: 2, sides: 4, sidesOpen: false, small: false });
    expect(rectsOverlap(under.mains[0]!, under.mains[1]!)).toBe(false);
    expect(under.sides!.y).toBeGreaterThan(under.mains[0]!.height);
  });

  it("gives a minion with its attachments out its own part, and all of it when it is the only one", () => {
    const { own, rest } = besideOwner(tablet, 2, 5);
    expect(rectsOverlap(own, rest!)).toBe(false);
    expect(own.width).toBeGreaterThan(rest!.width);
    expect(besideOwner(tablet, 2, 0)).toEqual({ own: tablet, rest: null });
  });

  it("lays your groups in two rows, and the opened one over both with the others beside it", () => {
    const area: Rect = { x: 0, y: 0, width: 800, height: 260 };
    const groups = [
      { group: "ally", count: 3 },
      { group: "support", count: 5 },
      { group: "upgrade", count: 7 },
    ] as const;
    for (const opened of [null, "ally", "support", "upgrade"] as const) {
      const places = gearPlaces(area, groups, opened, ["ally", "support"]);
      expect(places).toHaveLength(3);
      places.forEach(({ rect }, at) => {
        expect(rect.x + rect.width).toBeLessThanOrEqual(800.5);
        expect(rect.y + rect.height).toBeLessThanOrEqual(260.5);
        for (const other of places.slice(at + 1)) expect(rectsOverlap(rect, other.rect)).toBe(false);
      });
      if (opened) expect(places.find(({ group }) => group === opened)!.rect.height).toBe(260);
    }
  });

  it("grants the allies their whole width while the groups beside them can still stack", () => {
    const groups = [
      { group: "ally", count: 3 },
      { group: "support", count: 5 },
      { group: "upgrade", count: 7 },
    ] as const;
    const widthOf = (whole?: number) =>
      gearPlaces({ x: 0, y: 0, width: 630, height: 234 }, groups, null, ["ally", "support"], whole).map(
        ({ rect }) => rect.width,
      );
    const [allies, supports, upgrades] = widthOf(76);
    expect(allies).toBe(30 + 3 * 76 + 2 * 6);
    expect(supports).toBeGreaterThan(90);
    expect(upgrades).toBe(widthOf()[2]);
    // Too narrow for both: the row is shared as before.
    expect(gearPlaces({ x: 0, y: 0, width: 360, height: 234 }, groups, null, ["ally", "support"], 76)).toEqual(
      gearPlaces({ x: 0, y: 0, width: 360, height: 234 }, groups, null, ["ally", "support"]),
    );
  });
});
