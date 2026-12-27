import { describe, expect, it } from "vitest";
import { groupTileLayout } from "./loose-group-tile.js";
import {
  LOOSE_PLAY_FLOOR,
  LOOSE_PLAY_HEADER,
  LOOSE_PLAY_KEEP,
  looseColumnCardHeight,
  loosePlayAreaLayout,
  looseSideColumnWidth,
  type LooseGroupInput,
  type LoosePlayAreaLayout,
} from "./loose-play-area.js";
import type { Rect } from "./layout.js";
import { formColumnWidth } from "./play-area-row.js";
import { PLAY_GROUPS, type PlayGroup } from "./play-sheet.js";

/**
 * The play area's room at 1440x900, 1180x820, 1024x768, 820x1180 and 768x1024, solo and four-handed, at three card
 * sizes. The last two are upright.
 */
const SCREENS: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
  [
    "1440x900",
    [
      [998, 297],
      [998, 382],
      [998, 467],
    ],
  ],
  [
    "1440x900 team",
    [
      [758, 297],
      [758, 382],
      [758, 467],
    ],
  ],
  [
    "1180x820",
    [
      [794, 274],
      [794, 351],
      [794, 428],
    ],
  ],
  [
    "1180x820 team",
    [
      [560, 274],
      [560, 351],
      [560, 428],
    ],
  ],
  [
    "1024x768",
    [
      [661, 253],
      [661, 325],
      [661, 396],
    ],
  ],
  [
    "1024x768 team",
    [
      [443, 253],
      [443, 325],
      [443, 396],
    ],
  ],
  [
    "820x1180",
    [
      [586, 386],
      [586, 491],
      [586, 596],
    ],
  ],
  [
    "820x1180 team",
    [
      [614, 316],
      [614, 421],
      [614, 526],
    ],
  ],
  [
    "768x1024",
    [
      [560, 321],
      [560, 410],
      [560, 499],
    ],
  ],
  [
    "768x1024 team",
    [
      [588, 251],
      [588, 340],
      [588, 429],
    ],
  ],
];
const upright = (name: string): boolean => name.startsWith("820x") || name.startsWith("768x");
const SCALES = [1, 1.25, 1.5] as const;
const COUNTS = [1, 6, 12, 13, 25, 36] as const;

/** `count` cards as a long game mixes them: some of every group, mostly upgrades, a few of them copies. */
function table(count: number): readonly LooseGroupInput[] {
  const allies = Math.min(4, Math.floor(count / 6));
  const others = Math.min(2, Math.floor(count / 12));
  const supports = Math.floor((count - allies - others) / 3);
  const held: Record<PlayGroup, number> = {
    ally: allies,
    support: supports,
    upgrade: count - allies - others - supports,
    other: others,
  };
  return PLAY_GROUPS.map((kind) => ({
    kind,
    cards: Array.from({ length: held[kind] }, (_unused, i) => ({
      stack: `${kind}${i % Math.max(1, Math.ceil(held[kind] * 0.75))}`,
      attachments: kind === "ally" && i === 0 ? 2 : 0,
    })),
  }));
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

const inside = (box: Rect, area: Rect): boolean =>
  box.x >= area.x - 0.5 &&
  box.y >= area.y - 0.5 &&
  box.x + box.width <= area.x + area.width + 0.5 &&
  box.y + box.height <= area.y + area.height + 0.5;

const rectOf = ([width, height]: readonly [number, number]): Rect => ({ x: 250, y: 400, width, height });

function layoutOf(name: string, at: number, count: number, fold = true) {
  const sizes = SCREENS.find(([screen]) => screen === name)![1];
  return loosePlayAreaLayout({
    area: rectOf(sizes[at]!),
    groups: table(count),
    cardScale: SCALES[at]!,
    standard: rectOf(sizes[0]!),
    fold,
    portrait: upright(name),
  });
}

/** The height of the smallest card face a layout draws, whole or as a picture in a tile. */
const smallest = (layout: LoosePlayAreaLayout): number =>
  Math.min(
    ...layout.lanes.flatMap((lane) => lane.entries.map((entry) => entry.slot.height)),
    ...layout.tiles.flatMap((tile) =>
      groupTileLayout(tile.rect, tile.stacks.length).thumbs.map((thumb) => thumb.height),
    ),
  );

function check(layout: LoosePlayAreaLayout, area: Rect, count: number, where: string): void {
  const groups = table(count);
  const reached = new Map<PlayGroup, number[]>();
  const reach = (kind: PlayGroup, members: readonly number[]): void =>
    void reached.set(kind, [...(reached.get(kind) ?? []), ...members]);
  for (const lane of layout.lanes) for (const entry of lane.entries) reach(entry.kind, entry.members);
  for (const tile of layout.tiles) for (const members of tile.stacks) reach(tile.kind, members);
  for (const group of groups) {
    const indices = group.cards.map((_card, i) => i);
    expect(
      [...(reached.get(group.kind) ?? [])].sort((a, b) => a - b),
      where,
    ).toEqual(indices);
    if (group.cards.length > 0)
      expect(
        layout.heads.concat(layout.tiles).some((head) => head.kind === group.kind),
        where,
      ).toBe(true);
  }

  // Headings, lanes, tiles and the Sort column: none over another, none off the zone or on the heading line.
  const parts = [
    ...layout.heads.map((head) => head.rect),
    ...layout.lanes.map((lane) => lane.area),
    ...layout.tiles.map((tile) => tile.rect),
    ...(layout.end ? [layout.end] : []),
  ];
  const under = layout.end ? area : { ...area, y: area.y + LOOSE_PLAY_HEADER, height: area.height - LOOSE_PLAY_HEADER };
  parts.forEach((part, i) => {
    expect(inside(part, part === layout.end ? area : under), where).toBe(true);
    parts.slice(i + 1).forEach((other) => expect(overlaps(part, other), where).toBe(false));
  });
  for (const head of layout.heads)
    expect(Math.min(head.rect.width, head.rect.height), where).toBeGreaterThanOrEqual(44);

  for (const lane of layout.lanes) {
    lane.entries.forEach((entry, i) => {
      const { slot } = entry;
      expect(slot.x, where).toBeGreaterThanOrEqual(lane.area.x);
      expect(slot.y, where).toBeGreaterThanOrEqual(lane.area.y - 0.5);
      expect(slot.y + slot.height, where).toBeLessThanOrEqual(lane.area.y + lane.area.height + 0.5);
      expect(slot.height, where).toBeGreaterThanOrEqual(LOOSE_PLAY_FLOOR);
      // A card wider than its lane could never be scrolled wholly into it, so never pressed.
      expect(slot.width, where).toBeLessThanOrEqual(lane.area.width);
      for (const other of lane.entries.slice(i + 1)) expect(overlaps(slot, other.slot), where).toBe(false);
      if (entry.edgeRoom) for (const at of lane.entries) expect(overlaps(entry.edgeRoom, at.slot), where).toBe(false);
    });
    const past = lane.entries.some((entry) => entry.slot.x + entry.slot.width > lane.area.x + lane.area.width + 0.5);
    expect(lane.scrolls, where).toBe(past);
  }

  for (const tile of layout.tiles) {
    const { thumbs, foot } = groupTileLayout(tile.rect, tile.stacks.length);
    expect(thumbs, where).toHaveLength(tile.stacks.length);
    thumbs.forEach((thumb, i) => {
      expect(inside(thumb, tile.rect), where).toBe(true);
      expect(overlaps(thumb, foot), where).toBe(false);
      expect(thumb.width, where).toBeGreaterThanOrEqual(28);
      for (const other of thumbs.slice(i + 1)) expect(overlaps(thumb, other), where).toBe(false);
    });
  }
}

/** How far down the list of things that give way a layout is. */
const RANK = { row: 0, stacked: 1, two: 2, tiles: 3, scroll: 3 } as const;

/** The column a hero's three form cards ask for, fanned out, on a play area `inner` wide, and what is left beside it. */
function besideForms([inner, height]: readonly [number, number], scale: number): readonly [number, number] {
  const zone = inner + 8;
  const column = looseSideColumnWidth(zone, formColumnWidth(zone, height - LOOSE_PLAY_HEADER, 3, 1, scale, 1), 10);
  return [zone - 8 - 10 - column, height];
}

describe.each(SCREENS)("a full table at %s", (name, sizes) => {
  it("keeps every card reachable, readable and clear of the others", () => {
    SCALES.forEach((scale, at) => {
      for (const count of COUNTS)
        for (const fold of [true, false]) {
          const layout = layoutOf(name, at, count, fold);
          check(layout, rectOf(sizes[at]!), count, `${name} x${scale} ${count} fold ${fold}`);
          if (!fold || !upright(name)) expect(layout.tiles).toHaveLength(0);
        }
    });
  });

  it("does the same beside a hero's fanned-out form cards", () => {
    SCALES.forEach((scale, at) => {
      const size = besideForms(sizes[at]!, scale);
      expect(size[0]).toBeGreaterThanOrEqual(Math.min(LOOSE_PLAY_KEEP, sizes[at]![0]));
      for (const count of COUNTS) {
        const layout = loosePlayAreaLayout({
          area: rectOf(size),
          groups: table(count),
          cardScale: scale,
          standard: rectOf(besideForms(sizes[0]!, 1)),
          fold: true,
          portrait: upright(name),
        });
        check(layout, rectOf(size), count, `${name} x${scale} ${count} beside forms`);
      }
    });
  });

  it("gives way in order as cards are added", () => {
    let last = 0;
    for (let count = 1; count <= 36; count += 1) {
      const rank = RANK[layoutOf(name, 0, count).mode];
      expect(rank, `${count} cards`).toBeGreaterThanOrEqual(last);
      last = rank;
    }
    expect(layoutOf(name, 0, 1).mode).toBe("row");
  });

  it("never draws a card, whole or in a tile, smaller at a larger Card size", () => {
    for (const count of COUNTS) {
      const least = smallest(layoutOf(name, 0, count));
      for (const at of [1, 2])
        expect(smallest(layoutOf(name, at, count)), `${count} at x${SCALES[at]}`).toBeGreaterThanOrEqual(least);
    }
  });
});

describe("what gives way", () => {
  const layoutAt = (name: string, count: number) => layoutOf(name, 0, count);

  it("stacks copies, then takes two rows, then scrolls, in a wide area", () => {
    expect(RANK[layoutAt("1440x900", 6).mode]).toBeLessThan(RANK.two);
    expect(layoutAt("1440x900", 13).mode).toBe("two");
    expect(layoutAt("1440x900", 36).mode).toBe("scroll");
  });

  it("gives an ally room for its attachments' edges when the row has it to spare", () => {
    const layout = loosePlayAreaLayout({
      area: rectOf([998, 297]),
      groups: [{ kind: "ally", cards: [{ stack: null, attachments: 2 }] }],
      cardScale: 1,
      fold: true,
      portrait: false,
    });
    expect(layout.lanes[0]!.entries[0]!.edgeRoom?.width).toBeGreaterThan(0);
    expect(layout.lanes[0]!.scrolls).toBe(false);
  });

  it("puts groups in one lane rather than scroll them a card at a time", () => {
    const layout = loosePlayAreaLayout({
      area: rectOf([LOOSE_PLAY_KEEP, 253]),
      groups: table(13),
      cardScale: 1,
      fold: true,
      portrait: false,
    });
    for (const lane of layout.lanes) expect(lane.area.width).toBeGreaterThan(LOOSE_PLAY_KEEP / 2);
  });

  it("folds the upgrades and supports into tiles on an upright screen, only once cards do not fit", () => {
    expect(layoutAt("820x1180", 6).tiles).toHaveLength(0);
    const full = layoutAt("820x1180", 25);
    expect(full.mode).toBe("tiles");
    expect(full.tiles.map((tile) => tile.kind)).toEqual(["upgrade", "support", "other"]);
    expect(layoutAt("768x1024 team", 13).mode).toBe("tiles");
  });
});

describe("the column of second decks and form cards", () => {
  const fit = (inPlay: number, bottom: number, rows: readonly number[]) =>
    looseColumnCardHeight({ inPlay, top: 100, bottom, rows, gap: 8 });

  it("is no larger than the cards in play, however tall the row", () => {
    expect(fit(150, 600, [14])).toBe(150);
  });

  it("ends every row above the given foot, its own lines counted", () => {
    const rows = [14, 42];
    const height = fit(150, 360, rows);
    expect(height).toBe(98);
    expect(100 + 2 * height + 14 + 42 + 8).toBeLessThanOrEqual(360);
  });

  it("stays readable beside very small cards in play", () => {
    expect(fit(40, 600, [14])).toBe(96);
  });
});
