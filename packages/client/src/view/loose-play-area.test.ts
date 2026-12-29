import { describe, expect, it } from "vitest";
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
 * sizes. An upright screen draws its own tiles; the last two stand here as tall, narrow areas.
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
    campaign: 0,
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
  });
}

/** The height of the smallest card a layout draws, or of the one it measures when the cards are crowded. */
const smallest = (layout: LoosePlayAreaLayout): number =>
  layout.mode === "crowded"
    ? layout.cardHeight
    : Math.min(...layout.lanes.flatMap((lane) => lane.entries.map((entry) => entry.slot.height)));

function check(layout: LoosePlayAreaLayout, area: Rect, count: number, where: string): void {
  // Crowded, nothing is placed here (the cards are groups), but the column beside them still has a card to match.
  if (layout.mode === "crowded") {
    expect([layout.heads, layout.lanes, layout.end], where).toEqual([[], [], null]);
    expect(layout.cardHeight, where).toBeGreaterThanOrEqual(LOOSE_PLAY_FLOOR);
    expect(layout.cardHeight, where).toBeLessThanOrEqual(area.height);
    return;
  }
  const groups = table(count);
  const reached = new Map<PlayGroup, number[]>();
  for (const lane of layout.lanes)
    for (const { kind, members } of lane.entries) reached.set(kind, [...(reached.get(kind) ?? []), ...members]);
  for (const group of groups) {
    const indices = group.cards.map((_card, i) => i);
    expect(
      [...(reached.get(group.kind) ?? [])].sort((a, b) => a - b),
      where,
    ).toEqual(indices);
    if (group.cards.length > 0)
      expect(
        layout.heads.some((head) => head.kind === group.kind),
        where,
      ).toBe(true);
  }

  // Headings, lanes and the Sort column: none over another, none off the zone or on the heading line.
  const parts = [
    ...layout.heads.map((head) => head.rect),
    ...layout.lanes.map((lane) => lane.area),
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
      // No lane runs past its end: nothing on this table scrolls.
      expect(inside(slot, lane.area), where).toBe(true);
      expect(slot.height, where).toBeGreaterThanOrEqual(LOOSE_PLAY_FLOOR);
      for (const other of lane.entries.slice(i + 1)) expect(overlaps(slot, other.slot), where).toBe(false);
      if (entry.edgeRoom) for (const at of lane.entries) expect(overlaps(entry.edgeRoom, at.slot), where).toBe(false);
    });
  }
}

/** How far down the list of things that give way a layout is. */
const RANK = { row: 0, stacked: 1, two: 2, crowded: 3 } as const;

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

  it("never draws or measures a card smaller at a larger Card size", () => {
    for (const count of COUNTS) {
      const least = smallest(layoutOf(name, 0, count));
      for (const at of [1, 2])
        expect(smallest(layoutOf(name, at, count)), `${count} at x${SCALES[at]}`).toBeGreaterThanOrEqual(least);
    }
  });
});

describe("what gives way", () => {
  const layoutAt = (name: string, count: number) => layoutOf(name, 0, count);

  it("takes one row, then two rows, then is crowded, in a wide area", () => {
    expect(layoutAt("1440x900", 6).mode).toBe("row");
    expect(layoutAt("1440x900", 13).mode).toBe("two");
    expect(layoutAt("1440x900", 36).mode).toBe("crowded");
  });

  it("gives an ally room for its attachments' edges when the row has it to spare", () => {
    const layout = loosePlayAreaLayout({
      area: rectOf([998, 297]),
      groups: [{ kind: "ally", cards: [{ stack: null, attachments: 2 }] }],
      cardScale: 1,
      fold: true,
    });
    expect(layout.lanes[0]!.entries[0]!.edgeRoom?.width).toBeGreaterThan(0);
  });

  it("puts two groups in one lane, their headings one over the other, where lanes of their own would not fit", () => {
    const layout = loosePlayAreaLayout({
      area: rectOf([360, 400]),
      groups: table(7),
      cardScale: 1,
      fold: true,
    });
    expect(layout.mode).toBe("two");
    const shared = layout.lanes.find((lane) => new Set(lane.entries.map((entry) => entry.kind)).size > 1)!;
    const kinds = new Set(shared.entries.map((entry) => entry.kind));
    const heads = layout.heads.filter((head) => kinds.has(head.kind)).map((head) => head.rect);
    expect(new Set(heads.map((head) => head.x)).size).toBe(1);
  });
});

describe("copies of one card", () => {
  /** Counts of allies, upgrades and supports, the first `alike` upgrades copies of one card. */
  const lay = (
    [width, height]: readonly [number, number],
    counts: readonly [number, number, number],
    alike: number,
    fold = true,
  ) =>
    loosePlayAreaLayout({
      area: rectOf([width, height]),
      groups: (["ally", "upgrade", "support"] as const).map((kind, at) => ({
        kind,
        cards: Array.from({ length: counts[at]! }, (_unused, i) => ({
          stack: `${kind}${kind === "upgrade" && i < alike ? 0 : i}`,
          attachments: 0,
        })),
      })),
      cardScale: 1,
      fold,
    });

  it("lie apart wherever they fit, so no card moves when the game asks to choose among them", () => {
    for (const [name, sizes] of SCREENS)
      for (const size of sizes)
        for (let ally = 0; ally <= 3; ally += 1)
          for (let upgrade = 2; upgrade <= 7; upgrade += 1)
            for (let support = 0; support <= 3; support += 1) {
              const choosing = lay(size, [ally, upgrade, support], 2, false);
              if (choosing.mode === "crowded") continue;
              const where = `${name} ${size.join("x")}: ${ally} ${upgrade} ${support}`;
              expect(lay(size, [ally, upgrade, support], 2), where).toEqual(choosing);
            }
  });

  it("are stacked where the cards would not lie whole otherwise", () => {
    expect(lay([692, 253], [3, 7, 1], 3, false).mode).toBe("crowded");
    expect(lay([692, 253], [3, 7, 1], 3).mode).not.toBe("crowded");
  });

  it("are stacked in an area too short for two rows only for cards of nearly full height behind their own headings", () => {
    // A low play area at 1024x768: five upgrades there, three of them alike.
    expect(lay([461, 209], [0, 3, 0], 3).mode).toBe("row");
    expect(lay([461, 209], [0, 5, 0], 3)).toMatchObject({ mode: "stacked", cardHeight: 168 });
    // Lower, in the player's turn: 135 px of the 148 a full row gives.
    expect(lay([461, 187], [0, 5, 0], 2)).toMatchObject({ mode: "stacked", cardHeight: 135 });
    // A wide play area at 1024x768 in the player's turn: 128 px of the 171 a full row gives.
    expect(lay([708, 231], [1, 6, 0], 2).mode).toBe("crowded");
    // A lower one: 157 px allies of 165, but only with both headings over one another.
    expect(lay([461, 187], [1, 4, 0], 2).mode).toBe("crowded");
  });
});

/** A table as it grows: each card joins the ones before it. */
const GROWING: readonly PlayGroup[] = [
  ...(["ally", "upgrade", "support", "upgrade", "ally", "upgrade", "support"] as const),
  ...(["upgrade", "upgrade", "ally", "support", "upgrade", "upgrade", "other"] as const),
];

const grown = (count: number, attachments = 0): readonly LooseGroupInput[] =>
  PLAY_GROUPS.map((kind) => ({
    kind,
    cards: GROWING.slice(0, count)
      .filter((held) => held === kind)
      .map((_held, i) => ({ stack: `${kind}${i % 3}`, attachments: kind === "ally" && i === 0 ? attachments : 0 })),
  }));

describe("the largest cards for the room", () => {
  const at = (size: readonly [number, number], count: number, attachments = 0) =>
    loosePlayAreaLayout({ area: rectOf(size), groups: grown(count, attachments), cardScale: 1, fold: true });

  it("keeps a desktop's usual table in one row of cards most of its height, not two of half", () => {
    // 1440x900 with seven cards in play drew two rows of 135 px before (#659).
    for (const count of [3, 5, 7]) {
      const layout = at([998, 297], count);
      expect(layout.mode, `${count} cards`).toBe("row");
      expect(smallest(layout), `${count} cards`).toBeGreaterThanOrEqual(150);
    }
  });

  /** Cards by group, no two alike: allies, upgrades, supports, others. */
  const held = (counts: readonly [number, number, number, number?], attachments = 0): readonly LooseGroupInput[] =>
    (["ally", "upgrade", "support", "other"] as const).map((kind, at) => ({
      kind,
      cards: Array.from({ length: counts[at] ?? 0 }, (_unused, i) => ({
        stack: `${kind}${i}`,
        attachments: kind === "ally" && i === 0 ? attachments : 0,
      })),
    }));
  const lay = (
    size: readonly [number, number],
    groups: readonly LooseGroupInput[],
    cardScale = 1,
    height = size[1] * cardScale,
  ) =>
    loosePlayAreaLayout({
      area: rectOf([size[0], height]),
      groups,
      cardScale,
      standard: rectOf(size),
      fold: true,
    });
  const heightIn = (layout: LoosePlayAreaLayout, ally: boolean): number =>
    Math.min(
      ...layout.lanes.flatMap((lane) =>
        lane.entries.filter(({ kind }) => (kind === "ally") === ally).map(({ slot }) => slot.height),
      ),
    );

  it("keeps the cards whole under low stacked headings where nothing else fits", () => {
    // 549x246 is a table at 1180x820: two headings of 59 px beside a row of 120 px.
    for (const upgrades of [2, 3, 4]) {
      const layout = lay([549, 246], held([2, upgrades, 2]));
      expect(layout.mode, `${upgrades} upgrades`).toBe("two");
      expect(Math.min(...layout.heads.map(({ rect }) => rect.height))).toBeGreaterThanOrEqual(44);
    }
  });

  it("keeps cards whole in an area too short for the floor, as tall as one row there gives them", () => {
    // A low play area at 1366x650.
    for (const counts of [
      [1, 1, 0],
      [2, 2, 1],
    ] as const) {
      const layout = lay([715, 157], held(counts));
      expect(layout.mode, counts.join()).toBe("row");
      expect([heightIn(layout, true), heightIn(layout, false)], counts.join()).toEqual([135, 110]);
    }
    // Lower than 80 px, picture tiles say more than whole cards.
    expect(lay([461, 105], held([1, 1, 0])).mode).toBe("crowded");
  });

  it("stacks copies at a larger Card size too before its cards turn to tiles, a tenth short of the standard size's", () => {
    const alike = (upgrades: number) => ({
      kind: "upgrade" as const,
      cards: Array.from({ length: upgrades }, (_unused, i) => ({ stack: `upgrade${Math.max(1, i)}`, attachments: 0 })),
    });
    // At 1024x768 in the player's turn: the standard size, crowded, measures 146 px.
    expect(smallest(lay([666, 231], [alike(7), ...held([0, 0, 1])], 1.25, 297))).toBe(135);
    // At 1440x900 with two heroes there is no need to fall short.
    expect(smallest(lay([668, 297], [...held([3, 0, 0]), alike(7), ...held([0, 0, 3])], 1.25, 382))).toBe(135);
  });

  it("lets a row fall short of a low area's full height by a tenth before its cards turn to tiles", () => {
    // Of the 110 px a full row would give them there.
    const layout = lay([715, 157], held([2, 4, 2]));
    expect(layout.mode).toBe("row");
    expect(heightIn(layout, false)).toBe(101);
  });

  it("measures the column beside tiles in a low area against a card at the floor", () => {
    // At 1024x768 in the player's turn, where seven tenths of the full height would be 115 px.
    expect(lay([461, 187], held([2, 4, 2]))).toMatchObject({ mode: "crowded", cardHeight: 120 });
  });

  it("measures it lower still in an area under the floor, and against two short rows at a larger Card size", () => {
    expect(lay([461, 157], held([2, 5, 1]))).toMatchObject({ mode: "crowded", cardHeight: 110 });
    expect(lay([461, 283], held([3, 3, 2]), 1.5, 266)).toMatchObject({ mode: "crowded", cardHeight: 130 });
  });

  it("stacks copies at a larger Card size only in an area too short for two rows, where they may fall short too", () => {
    const alike = held([1, 2, 2]).map((group) => ({
      ...group,
      cards: group.cards.map((card) => ({ ...card, stack: group.kind })),
    }));
    expect(lay([461, 213], alike, 1.25, 200).mode).toBe("stacked");
    expect(lay([461, 227], alike, 1.25, 250).mode).toBe("crowded");
  });

  it("turns no card to tiles and back as a window at a larger Card size grows a pixel at a time", () => {
    // A window 1000 px wide and 716 to 740 px high at Card size 1.25: the area's height, and the standard size's.
    for (const [height, standard] of [
      [293, 228],
      [294, 228],
      [297, 231],
      [298, 231],
      [298, 232],
      [300, 233],
      [301, 234],
      [304, 236],
      [305, 237],
      [308, 239],
      [308, 240],
    ] as const)
      expect(lay([645, standard], held([2, 4, 2]), 1.25, height).mode, `${height} ${standard}`).toBe("two");
  });

  it("keeps cards whole at a larger Card size that leaves the area shorter than the standard one", () => {
    // A low play area at 1180x820 and Card size 1.25: 230 px where the standard size has 246.
    for (const counts of [
      [1, 0, 0],
      [0, 2, 0],
      [1, 1, 0],
    ] as const)
      expect(lay([549, 246], held(counts), 1.25, 230).mode, counts.join()).toBe("row");
  });

  it("stacks headings lower where cards then fill two rows clearly larger, and for no other gain", () => {
    // A wide play area at 1024x768 and Card size 1.5, a second deck beside the cards: 162 px behind higher headings.
    expect(smallest(lay([462, 253], held([2, 3, 1]), 1.5, 396))).toBe(185);
    // At the standard size one lane of all three groups would be larger, but its groups are harder to tell apart.
    const ordinary = lay([692, 253], held([1, 1, 3]));
    expect(ordinary.lanes).toHaveLength(3);
  });

  it("lays the allies at the full height beside two rows of the others", () => {
    // A table at 1440x900 with this few cards drew them all 122 px high.
    const layout = lay([697, 251], held([2, 2, 1]));
    expect(heightIn(layout, true)).toBeGreaterThanOrEqual(200);
    expect(heightIn(layout, false)).toBeGreaterThanOrEqual(120);
    const y = (kind: PlayGroup): number => layout.heads.find((head) => head.kind === kind)!.rect.y;
    expect(y("upgrade")).toBeLessThan(y("support"));
    expect(y("ally")).toBe(y("upgrade"));
  });

  it("never gives up the allies' height for others hardly larger", () => {
    // A table at 2560x1440: one row has allies of 292 px beside others of 238; two even rows are 246.
    const layout = lay([1919, 518], held([3, 1, 4, 1]));
    expect(heightIn(layout, true)).toBeGreaterThanOrEqual(292);
    expect(heightIn(layout, false)).toBeGreaterThanOrEqual(238);
  });

  it("keeps one row where two would draw its cards hardly larger", () => {
    // Two rows of 135 px against one of 123.
    expect(lay([782, 297], held([0, 4, 3])).mode).toBe("row");
  });

  it("parts the groups between two rows the way that draws the cards larger", () => {
    // A wide play area at 1440x900, four heroes and a second deck: allies and supports over the upgrades are 127 px.
    expect(smallest(lay([582, 297], held([2, 2, 3])))).toBe(135);
  });

  it("draws the smallest card larger at a larger Card size, whatever the allies had", () => {
    const groups = held([2, 6, 1]);
    const least = smallest(lay([1700, 480], groups));
    expect(smallest(lay([1700, 480], groups, 1.5))).toBeGreaterThan(least * 1.3);
  });

  it("never draws a card smaller for what is attached to an ally", () => {
    for (const [, sizes] of SCREENS)
      for (const size of sizes)
        for (let ally = 1; ally <= 3; ally += 1)
          for (let upgrade = 0; upgrade <= 4; upgrade += 1) {
            const [bare, attached] = [0, 3].map((count) => lay(size, held([ally, upgrade, 1], count)));
            const heights = (layout: LoosePlayAreaLayout) =>
              layout.lanes.map((lane) => lane.entries.map(({ slot }) => slot.height));
            expect(heights(attached!), `${size.join("x")} ${ally} ${upgrade}`).toEqual(heights(bare!));
          }
  });

  it("shows attachments' edges beside allies at the full height where width is left", () => {
    const layout = lay([794, 274], held([1, 4, 2], 1));
    expect(heightIn(layout, true)).toBeGreaterThan(200);
    expect(layout.lanes[0]!.entries[0]!.edgeRoom?.width).toBeGreaterThan(0);
  });

  it("takes a second row only where that draws larger cards than one row would", () => {
    // Room for either: two rows of 178 px beat one row of the same seven cards, held narrow by three headings.
    const tall = at([998, 382], 7);
    expect(tall.mode).toBe("two");
    expect(smallest(tall)).toBeGreaterThan(151);
    // Two rows that the width, not the height, holds back are drawn smaller rather than given up.
    expect(at([560, 274], 10).mode).toBe("two");
  });

  it("never makes the smallest card clearly larger as another is added, though allies may be, beside two rows", () => {
    // 1440x900: a second support takes the others from one row to two, and the allies to the full height, by design.
    const [before, after] = [lay([1022, 297], held([3, 3, 1])), lay([1022, 297], held([3, 3, 2]))];
    expect([heightIn(before, true), heightIn(after, true)]).toEqual([185, 275]);
    expect(smallest(after)).toBeLessThanOrEqual(smallest(before));
    for (const [name, sizes] of SCREENS)
      for (const size of sizes) {
        let least = Infinity;
        for (let count = 1; count <= 14; count += 1) {
          const layout = at(size, count);
          const shared = layout.lanes.some((lane) => new Set(lane.entries.map((entry) => entry.kind)).size > 1);
          const stacked = layout.lanes.some((lane) => lane.entries.some((entry) => entry.members.length > 1));
          // Sharing a lane or stacking copies is the last resort before tiles, and may leave more room than it needs.
          if (layout.mode === "crowded" || shared || stacked) break;
          // Larger allies may be worth up to a tenth of the smallest card.
          expect(smallest(layout), `${name} ${size.join("x")} at ${count}`).toBeLessThanOrEqual(least * 1.1);
          least = Math.min(least, smallest(layout));
        }
      }
  });

  it("keeps everything in its place, attachments' edges included, from one card to fourteen", () => {
    for (const [name, sizes] of SCREENS)
      for (const size of sizes)
        for (let count = 1; count <= 14; count += 1) {
          const layout = at(size, count, 3);
          const where = `${name} ${size.join("x")} at ${count}`;
          const area = rectOf(size);
          const slots = layout.lanes.flatMap((lane) =>
            lane.entries.flatMap((entry) => (entry.edgeRoom ? [entry.slot, entry.edgeRoom] : [entry.slot])),
          );
          slots.forEach((slot, i) => {
            expect(inside(slot, area), where).toBe(true);
            for (const other of slots.slice(i + 1)) expect(overlaps(slot, other), where).toBe(false);
            for (const head of layout.heads) expect(overlaps(slot, head.rect), where).toBe(false);
          });
        }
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
