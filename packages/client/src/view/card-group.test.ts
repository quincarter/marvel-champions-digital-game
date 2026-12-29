import { describe, expect, it } from "vitest";
import {
  alliesRead,
  cardsPlace,
  headingBeside,
  headingOverPress,
  hostOutPlaces,
  PLAY_READ,
  GROUP_HEADING,
  groupPress,
  besideOwner,
  broadStack,
  gearPlaces,
  layGroup,
  LOWEST_GROUP,
  SCHEME_ASPECT,
  schemesPlaces,
  smallGearPlaces,
  smallTableLie,
  type GroupShape,
  smallPlayLie,
  closedPlayLie,
  sortPlace,
} from "./card-group.js";
import { pictureTilePlan } from "./picture-tile.js";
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

describe("a small table's groups", () => {
  const column: Rect = { x: 6, y: 370, width: 197, height: 64 };

  it("folds into a stack with a broad front card, every card with a part in sight", () => {
    for (let front = 0; front < 7; front += 1) {
      const lie = broadStack(column, shape(7, { front, numbered: false }))!;
      expect(lie.cards).toHaveLength(7);
      expect(lie.cards[front]!.rect.width).toBeGreaterThanOrEqual(60);
      allSeen(column, lie, 8);
    }
    expect(broadStack({ ...column, width: 130 }, shape(6))).toBeNull();
  });

  it("stands three allies side by side, and stacks five", () => {
    expect(smallTableLie({ ...column, height: 130 }, shape(3)).mode).toBe("tiles");
    expect(smallTableLie(column, shape(5)).mode).toBe("stack");
  });

  it("lays whole cards where they can be read", () => {
    expect(smallTableLie({ x: 0, y: 0, width: 400, height: 160 }, shape(3)).mode).toBe("whole");
  });

  const groups = [
    { group: "ally", count: 3 },
    { group: "upgrade", count: 7 },
    { group: "support", count: 5 },
  ];
  it.each([
    ["a tall column", { x: 6, y: 350, width: 197, height: 340 }],
    ["a low column", { x: 6, y: 420, width: 197, height: 120 }],
    ["a wide row", { x: 140, y: 230, width: 360, height: 70 }],
  ] as const)("shares %s out with nothing over anything else", (_name, area) => {
    const places = smallGearPlaces(area, area, groups, "ally", 18);
    expect(places.map(({ group }) => group).sort()).toEqual(["ally", "support", "upgrade"]);
    for (const [at, { rect }] of places.entries()) {
      expect(rect.x + rect.width).toBeLessThanOrEqual(area.x + area.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(area.y + area.height);
      for (const other of places.slice(at + 1)) expect(rectsOverlap(rect, other.rect)).toBe(false);
    }
  });

  it("lays rows across a column too narrow for the allies beside another group, so each says its health", () => {
    const area: Rect = { x: 6, y: 420, width: 178, height: 74 };
    const two = groups.filter(({ group }) => group !== "support");
    const places = smallGearPlaces(area, area, [{ group: "ally", count: 4 }, two[1]!], "ally", 18);
    expect(places.map(({ rect }) => rect.width)).toEqual([178, 178]);
    expect(places[0]!.rect.height).toBeGreaterThanOrEqual(places[1]!.rect.height);
    expect(places[1]!.rect.height).toBe(LOWEST_GROUP);
    expect(rectsOverlap(places[0]!.rect, places[1]!.rect)).toBe(false);
    // One ally stands in its own half: nothing changes.
    const few = smallGearPlaces(area, area, [{ group: "ally", count: 1 }, two[1]!], "ally", 18);
    expect(few[0]!.rect.y).toBe(few[1]!.rect.y);
  });
});

describe("a small table's rows shared between groups", () => {
  const HEADING = 18;
  type Kind = "ally" | "upgrade" | "support";
  const held = (ally: number, upgrade: number, support: number): { group: Kind; count: number }[] =>
    [
      { group: "ally" as const, count: ally },
      { group: "upgrade" as const, count: upgrade },
      { group: "support" as const, count: support },
    ].filter(({ count }) => count > 0);
  const lay = (column: Rect, groups: ReturnType<typeof held>) => smallPlayLie(column, column, groups, "ally", HEADING);
  type Places = ReturnType<typeof lay>["places"];
  /** How each group lies closed: the smaller side of its smallest card (0 once one is folded), and whether whole. */
  const seen = (places: Places, groups: ReturnType<typeof held>) =>
    new Map(
      places.map((place) => {
        const count = groups.find((each) => each.group === place.group)!.count;
        const { mode, cards } = closedPlayLie(place, count, place.group === "ally");
        const size = Math.min(...cards.map(({ rect }) => Math.min(rect.width, rect.height)));
        const flat = mode === "whole" || mode === "tiles";
        const { width, height } = cards[0]!.rect;
        return [place.group, { size: flat ? size : 0, whole: mode === "whole", flat, width, height }];
      }),
    );
  /** Every table of up to 4 allies, 7 upgrades and 3 supports in each of `columns`. */
  const tables = (
    columns: readonly Rect[],
    check: (column: Rect, groups: ReturnType<typeof held>, at: string) => void,
  ) => {
    for (const column of columns)
      for (let ally = 0; ally <= 4; ally += 1)
        for (let upgrade = 0; upgrade <= 7; upgrade += 1)
          for (let support = 0; support <= 3; support += 1)
            if (ally + upgrade + support > 0)
              check(
                column,
                held(ally, upgrade, support),
                `${column.width}x${column.height}: ${ally} ${upgrade} ${support}`,
              );
  };
  // Your column on an upright tablet and on two phones, over the piles (#659).
  const TABLET: Rect = { x: 16, y: 400, width: 370, height: 300 };
  const COLUMNS: readonly Rect[] = [
    TABLET,
    { x: 16, y: 400, width: 366, height: 282 },
    { x: 16, y: 400, width: 420, height: 380 },
    { x: 6, y: 360, width: 194, height: 317 },
    { x: 6, y: 360, width: 197, height: 290 },
    { x: 6, y: 260, width: 178, height: 180 },
    // Where shared rows would leave the allies a pixel or two smaller.
    { x: 6, y: 260, width: 404, height: 315 },
    { x: 6, y: 260, width: 200, height: 270 },
  ];

  it("puts upgrades beside supports where both then lie larger, the allies no smaller", () => {
    const groups = held(2, 3, 2);
    const { places } = lay(TABLET, groups);
    const laid = seen(places, groups);
    // A group to a row drew the upgrades 48 px high here.
    expect(laid.get("upgrade")!.size).toBeGreaterThanOrEqual(64);
    expect(laid.get("support")!.size).toBeGreaterThanOrEqual(64);
    expect(laid.get("ally")!.size).toBeGreaterThanOrEqual(96);
    expect(places[1]!.rect.y).toBe(places[2]!.rect.y);
  });

  it("keeps a group to its row, and its stack, where sharing would not keep every card in sight", () => {
    const { places } = lay(TABLET, held(3, 6, 3));
    expect(new Set(places.map(({ rect }) => rect.y)).size).toBe(3);
    expect(places.every(({ least }) => least === undefined)).toBe(true);
  });

  it("lays a phone's three upgrades side by side in their own row", () => {
    const groups = held(2, 3, 2);
    // Your column at 412x924.
    const { places } = lay({ x: 6, y: 360, width: 194, height: 315 }, groups);
    expect(seen(places, groups).get("upgrade")!.size).toBeGreaterThanOrEqual(56);
    expect(new Set(places.map(({ rect }) => rect.y)).size).toBe(3);
  });

  it("never makes your allies smaller, or a group's whole cards picture tiles, to share a row", () =>
    tables(COLUMNS, (column, groups, at) => {
      const { places } = lay(column, groups);
      const after = seen(places, groups);
      const before = seen(smallGearPlaces(column, column, groups, "ally", HEADING), groups);
      for (const [group, was] of before) {
        const now = after.get(group);
        if (!now) continue;
        if (was.whole) expect(now.whole, `${at} ${group}`).toBe(true);
        if (group !== "ally" || !was.flat || (now.whole && !was.whole)) continue;
        // Neither side: a tile as wide as before but lower is a smaller ally too.
        expect(now.flat, at).toBe(true);
        expect(now.width, at).toBeGreaterThanOrEqual(was.width);
        expect(now.height, at).toBeGreaterThanOrEqual(was.height);
      }
    }));

  it("keeps two supports whole beside a stack of upgrades, rather than share their row as tiles", () => {
    // A wide play area at 768x1024 and Card size 1.25, where the allies have a place of their own.
    const groups = held(3, 6, 2);
    const allies = { x: 225, y: 503, width: 515, height: 215 };
    const { places } = smallPlayLie(allies, { x: 28, y: 723, width: 631, height: 203 }, groups, "ally", HEADING);
    expect(seen(places, groups).get("support")!.whole).toBe(true);
  });

  it("keeps two allies side by side at the 50 px they are read at, narrower than a shared row's tiles", () => {
    // The hero's cards at 667x375, enemies on one side and heroes on the other.
    const groups = held(2, 2, 3);
    const { places } = lay({ x: 137, y: 198, width: 343, height: 92 }, groups);
    expect(seen(places, groups).get("ally")).toMatchObject({ flat: true, width: 50 });
  });

  it("keeps a stack in a row too low for tiles as large as a shared row's", () => {
    // Your column at 412x924 with two heroes: three supports 48 px high say more as a stack than cut to 60x48.
    const groups = held(1, 4, 3);
    const { places } = lay({ x: 6, y: 399, width: 194, height: 271 }, groups);
    expect(seen(places, groups).get("support")!.flat).toBe(false);
  });

  it("puts Sort at the end of the first row, off every heading, wherever the first group had it", () =>
    tables(COLUMNS, (column, groups, at) => {
      const { places } = lay(column, groups);
      const sort = sortPlace(places);
      const [first] = smallGearPlaces(column, column, groups, "ally", HEADING);
      if (first!.rect.width >= 130 && !headingBeside(first!.rect)) expect(sort, at).not.toBeNull();
      if (!sort) return;
      expect(sort.chip.y, at).toBe(places[0]!.rect.y);
      const row = places.filter(({ rect }) => rect.y === sort.chip.y);
      for (const { group, rect } of row) {
        const heading = group === sort.group ? sort.heading : { ...rect, height: HEADING };
        expect(rectsOverlap(heading, sort.chip), `${at} ${group}`).toBe(false);
        // A shared row's heading keeps the width it asks for.
        if (row.length > 1 && places.some(({ least }) => least)) expect(heading.width, at).toBeGreaterThanOrEqual(82);
      }
    }));

  it("keeps every group in its column and off the others, from one card to fourteen", () =>
    tables(COLUMNS, (column, groups, at) => {
      const { places, headings } = lay(column, groups);
      const rects = [...places, ...headings].map(({ rect }) => rect);
      expect(rects, at).toHaveLength(groups.length);
      rects.forEach((rect, i) => {
        expect(rect.x, at).toBeGreaterThanOrEqual(column.x);
        expect(rect.y, at).toBeGreaterThanOrEqual(column.y);
        expect(rect.x + rect.width, at).toBeLessThanOrEqual(column.x + column.width);
        expect(rect.y + rect.height, at).toBeLessThanOrEqual(column.y + column.height);
        for (const other of rects.slice(i + 1)) expect(rectsOverlap(rect, other), at).toBe(false);
      });
    }));
});

describe("a press on a small card of a group", () => {
  const closed = { opened: false, inSight: true, tilesFan: false };
  it("reads one whose numbers are in sight, and fans the rest out", () => {
    expect(groupPress("tiles", closed)).toEqual({ inSight: true, reads: true });
    expect(groupPress("stack", closed)).toEqual({ inSight: false, reads: false });
    expect(groupPress("small", closed)).toEqual({ inSight: false, reads: false });
    expect(groupPress("tiles", { ...closed, inSight: false })).toEqual({ inSight: false, reads: false });
  });
  it("fans supports and upgrades out from their tiles, and reads them whole", () => {
    expect(groupPress("tiles", { ...closed, tilesFan: true })).toEqual({ inSight: true, reads: false });
    expect(groupPress("whole", { ...closed, tilesFan: true })).toEqual({ inSight: true, reads: true });
  });
});

it("presses a heading a finger high, and never on the group over it", () => {
  const heading = { x: 10, y: 100, width: 80, height: GROUP_HEADING };
  expect(headingOverPress(heading)).toEqual({ ...heading, y: 91, height: GROUP_HEADING + 9 });
});

describe("a fan in a row too low for whole cards", () => {
  const low = { x: 200, y: 100, width: 590, height: 46 };
  const lie = (count: number, front: number, numbered = false) =>
    layGroup(low, { count, front, aspect: CARD_ASPECT, numbered, readable: 76, opened: true });

  it("has them as picture tiles as tall as the row, and brings the front one into view", () => {
    for (const front of [0, 8, 15]) {
      const { mode, cards } = lie(16, front);
      expect(mode).toBe("fan");
      for (const { rect, look } of cards) expect([rect.width >= 74, rect.height, look]).toEqual([true, 46, "tile"]);
      expect(cards[front]!.shown).toEqual(cards[front]!.rect);
    }
  });

  it("keeps every card with a number in sight", () => {
    for (const { rect, shown } of lie(8, 0, true).cards) expect(shown).toEqual(rect);
  });
});

it("leaves the strips of allies that are read wide enough for their health", () => {
  for (let width = 80; width < 200; width += 1)
    for (const count of [2, 3, 4]) {
      const area = { x: 0, y: 0, width, height: 40 };
      if (!alliesRead(area, count)) continue;
      const shape = { count, front: 0, aspect: CARD_ASPECT, numbered: true, readable: PLAY_READ, opened: false };
      const { cards } = smallTableLie(cardsPlace(area, headingBeside(area)), shape);
      for (const { shown } of cards) expect(shown.width, `${count} in ${width}`).toBeGreaterThanOrEqual(20);
    }
});

describe("a minion out with its attachments", () => {
  const rows = [
    { x: 137, y: 100, width: 393, height: 69 },
    { x: 176, y: 100, width: 508, height: 64 },
    { x: 12, y: 200, width: 351, height: 117 },
    { x: 6, y: 200, width: 348, height: 92 },
    { x: 440, y: 200, width: 246, height: 105 },
  ];
  it.each(rows)("shows both large enough to read in a row of $width x $height", (row) => {
    for (const count of [1, 2, 3, 4, 5, 6]) {
      const { host, attached, look } = hostOutPlaces(row, count);
      const { cards } = layGroup(cardsPlace(attached), {
        count,
        front: 0,
        aspect: CARD_ASPECT,
        numbered: false,
        readable: 76,
        rowShare: 0.5,
        opened: true,
      });
      // A row high enough for a whole card shows the minion as one, however much it holds.
      expect(look, `${count} attached`).toBe(row.height > 80 ? "whole" : "tile");
      if (look === "tile") {
        const { name } = pictureTilePlan({
          rect: host,
          stats: [
            { label: "ATK", value: "2" },
            { label: "SCH", value: "1" },
          ],
          bar: true,
          hero: false,
          counters: 0,
          attachments: 0,
          plates: [{ words: "Guard", rank: 3 }],
          name: "Zola's Mutate",
        });
        expect(name.rect.width, `${count} attached`).toBeGreaterThanOrEqual(30);
      }
      if (count <= 2) for (const { rect, shown } of cards) expect(shown.width).toBeCloseTo(rect.width);
      const all = [host, ...cards.map((card) => card.rect)];
      for (const rect of all) expect(rect.width).toBeGreaterThanOrEqual(40);
      // More than fit run on past what the minion leaves them, where they are clipped and scroll.
      for (const rect of [host, attached, ...(count <= 2 ? cards.map((card) => card.rect) : [])]) {
        expect(rect.x).toBeGreaterThanOrEqual(row.x - 0.5);
        expect(rect.x + rect.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
      }
      for (const { shown } of cards) expect(rectsOverlap(shown, host)).toBe(false);
    }
  });
});
