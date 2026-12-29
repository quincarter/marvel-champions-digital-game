import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formFactorFor, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { holdTableDensity } from "../../view/table-density.js";
import { transportLayout } from "../../view/replay-transport-model.js";
import { GROUP_HEADING, LOWEST_GROUP, smallGearPlaces, smallPlayRects } from "../../view/card-group.js";
import { enemyTiles } from "../../view/tile-rows.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";
import { payFlanks } from "../../view/pay-on-table.js";
import type { PlaceInput } from "../table-layout.js";
import { smallZones } from "./phone-zones.js";

const PHONES: readonly (readonly [string, number, number])[] = [
  ["iPhone SE", 375, 667],
  ["iPhone SE sideways", 667, 375],
  ["Pixel", 412, 924],
  ["Pixel sideways", 924, 412],
  ["Pixel in a browser, sideways", 860, 360],
  ["the smallest phone sideways", 568, 320],
  ["iPhone Pro Max", 440, 956],
  ["iPhone Pro Max sideways", 956, 440],
  ["a TV in couch mode at 200%", 960, 540],
  ["a TV in couch mode at a saved 300%", 889, 500],
  ["a tablet at the Tablet density", 1180, 820],
  ["an older tablet at it", 1024, 768],
  ["a desktop at it", 1440, 900],
  ["a large desktop at it", 2560, 1440],
];

/** Only the larger screens above are moved by it: the rest have the pictures anyway. */
beforeEach(() => holdTableDensity("tablet"));
afterEach(() => holdTableDensity("desktop"));

function inputFor(width: number, height: number, { activeTab: _tab, ...options }: LayoutOptions): PlaceInput {
  const viewport: Rect = { x: 0, y: 0, width, height };
  const x = options.guideRail?.width ?? 0;
  const area: Rect = {
    x,
    y: 0,
    width: width - x - (options.villainDock ?? 0),
    height: height - (options.villainFoot ?? 0),
  };
  return { formFactor: formFactorFor(width, height), viewport, area, options };
}

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

describe.each(PHONES)("both faces on a phone: %s", (_name, width, height) => {
  const cases: [string, LayoutOptions][] = [
    // With something docked at both sides a short table stands upright: see "docked beside it" below.
    ...Object.entries(LAYOUT_CASES).filter(
      ([, options]) => isPlayed(formFactorFor(width, height), options) && !(options.guideRail && options.villainDock),
    ),
    ["villain phase", { playerCount: 1, villainFoot: width > height ? 89 : 158 }],
    ["villain phase over a team", { playerCount: 4, villainFoot: width > height ? 89 : 158 }],
    ["a watched replay", { playerCount: 4, replay: true }],
    // On the smallest the dock and the two bars leave 100px for the whole table.
    ...(height < 360
      ? []
      : [
          [
            "villain phase opened to read, under a turn row",
            { playerCount: 4, chromeExtra: 44, villainFoot: width > height ? 140 : 192 },
          ] satisfies [string, LayoutOptions],
        ]),
    ["villain phase opened to read", { playerCount: 4, villainFoot: width > height ? 140 : 192 }],
  ];

  it.each(cases)("shows every zone at once, none over another: %s", (_case, options) => {
    const { area, ...rest } = inputFor(width, height, options);
    const at = smallZones({ area, ...rest });
    const { chrome, tabs, playArea, myPiles, hand, actionBar, team, threat, enemies, encounter } = at.zones;
    const { hero, villain } = at.sides!;
    expect(tabs).toBeNull();
    const own = smallPlayRects(playArea!, at.zones.me!, myPiles!, null);
    const [allies, others] = smallGearPlaces(
      own.allies,
      own.rest,
      [
        { group: "ally", count: 4 },
        { group: "upgrade", count: 21 },
      ],
      "ally",
      GROUP_HEADING,
    );
    const table = {
      "hero numbers": hero.info,
      "villain numbers": villain.info,
      threat,
      enemies,
      encounter,
      allies: allies!.rect,
      rest: others!.rect,
      myPiles,
      team,
    };
    // A remark lies over the faces: two lines of it, clear of the first line of either side's numbers.
    if (height > width) {
      expect(inside(at.talk!, area)).toBe(true);
      expect(at.talk!.height).toBeGreaterThanOrEqual(38);
      for (const side of [hero, villain]) expect(at.talk!.y + at.talk!.height).toBeLessThanOrEqual(side.info.y + 8);
    } else expect(at.talk).toBeUndefined();
    const zones = Object.entries(table).filter((zone): zone is [string, Rect] => zone[1] !== null);
    zones.forEach(([name, rect], index) => {
      expect(rect.width, name).toBeGreaterThan(40);
      // A group of your cards lies as a stack as low as this, its heading beside it.
      const least = name === "allies" || name === "rest" ? LOWEST_GROUP : 38;
      expect(rect.height, name).toBeGreaterThanOrEqual(least);
      expect(rect.x, name).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width, name).toBeLessThanOrEqual(width);
      expect(rect.y, name).toBeGreaterThanOrEqual(chrome.y + chrome.height);
      if (!name.endsWith("numbers"))
        expect(rect.y + rect.height - at.tableWindow.y, name).toBeLessThanOrEqual(at.contentHeight);
      // In sight as the table stands, not only once it is scrolled.
      if (["threat", "enemies", "team"].includes(name) || (name.endsWith("numbers") && height > width))
        expect(inside(rect, at.tableWindow), `${name} in sight`).toBe(true);
      for (const [other, against] of zones.slice(index + 1))
        expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
    });
    expect(inside(hero.info, hero.rect)).toBe(true);
    expect(inside(villain.info, villain.rect)).toBe(true);
    const pinned = [hand, actionBar, ...(at.basics ? [at.basics] : [])].filter((rect) => rect.height > 0);
    pinned.forEach((rect, index) => {
      expect(inside(rect, area)).toBe(true);
      expect(rect.y).toBeGreaterThanOrEqual(at.tableWindow.y);
      for (const against of pinned.slice(index + 1)) expect(rectsOverlap(rect, against)).toBe(false);
    });
    // Sideways the faces reach the foot of the screen, so the numbers have to stand clear of the buttons over them.
    if (width > height)
      for (const rect of pinned) for (const side of [hero, villain]) expect(rectsOverlap(rect, side.info)).toBe(false);
  });

  it("gives a replay's controls the width of the screen, each inside it", () => {
    const input = inputFor(width, height, { playerCount: 2, replay: true });
    const bar = smallZones(input).zones.actionBar;
    const titleBar = input.formFactor === "phone" ? { x: 0, y: 0, width, height: 36 } : null;
    const { controls, seek } = transportLayout(bar, { titleBar });
    const screen: Rect = { x: 0, y: 0, width, height };
    for (const rect of [...controls.values(), seek]) expect(inside(rect, screen)).toBe(true);
  });

  it.skipIf(height < 360)(
    "keeps the villain's cards where they are as his phase opens, and three minions in sight",
    () => {
      const docks = width > height ? [89, 140] : [158, 192];
      const [short, open] = docks.map((villainFoot) => {
        const { enemies, encounter } = smallZones(inputFor(width, height, { playerCount: 1, villainFoot })).zones;
        expect(enemyTiles(enemies!, 3, 0, true).rows.scrolls).toBe(false);
        return { x: enemies!.x, width: enemies!.width, piles: encounter!.x };
      });
      expect(open!.x).toBe(short!.x + (open!.width === short!.width ? 0 : short!.width - open!.width));
      expect(open!.piles).toBe(short!.piles);
    },
  );

  it.skipIf(height < 360)("keeps engaged enemies in sight at every Card size, with the villain phase docked", () => {
    for (const playerCount of [1, 2, 4])
      for (const cardScale of [1, 1.25, 1.5])
        for (const villainFoot of width > height ? [0, 89, 140] : [0, 158, 192])
          for (const chromeExtra of [0, 44]) {
            const at = smallZones(inputFor(width, height, { playerCount, cardScale, villainFoot, chromeExtra }));
            // A turn row over a phase opened to read leaves the smallest screens one low row.
            const squeezed = chromeExtra > 0 && villainFoot >= 140 && Math.min(width, height) < 400;
            const enemies = squeezed ? (width > height ? 2 : 3) : 5;
            const { rows } = enemyTiles(at.zones.enemies!, enemies, 0, true);
            const name = `${playerCount} at ${cardScale}, ${villainFoot} and ${chromeExtra}`;
            expect(rows.scrolls, name).toBe(false);
            for (const slot of rows.slots) expect(inside(slot, at.tableWindow), name).toBe(true);
            // Nor does a card attached to the villain, or his environments, push one of them out.
            for (const extras of [1, 2])
              expect(
                enemyTiles(at.zones.enemies!, enemies - 1, extras, true).rows.scrolls,
                `${extras} more, ${name}`,
              ).toBe(false);
          }
  });

  it("stands on one screen, alone or with a team, with nothing to scroll", () => {
    for (const playerCount of [1, 4]) {
      const at = smallZones(inputFor(width, height, { playerCount }));
      expect(at.contentHeight).toBeLessThanOrEqual(at.tableWindow.height + 1);
    }
  });

  it("opens every card in play under the schemes, so both faces and the threat stay in sight", () => {
    const { playSheet, zones, sides } = smallZones(inputFor(width, height, { playerCount: 2 }));
    expect(playSheet!.height).toBeGreaterThan(height * 0.45);
    for (const rect of [zones.threat!, sides!.hero.info, sides!.villain.info])
      expect(rectsOverlap(playSheet!, rect)).toBe(false);
  });
});

describe.each([
  [960, 540],
  [889, 500],
])("a short table with something docked beside it, at %i x %i", (width, height) => {
  it.each([
    ["the log", 0, 364],
    ["a lesson's guide", 300, 0],
    ["both", 300, 360],
  ])("keeps every zone inside what is left, and a hand to press: %s", (_name, left, dock) => {
    const docked: LayoutOptions = {
      playerCount: 1,
      villainDock: dock,
      ...(left > 0 ? { guideRail: { side: "left", width: left } } : {}),
    };
    const cases: LayoutOptions[] = [
      docked,
      { ...docked, playerCount: 4 },
      { ...docked, cardScale: 1.5 },
      ...(left > 0 && dock > 0 ? [] : [{ ...docked, playerCount: 4, chromeExtra: 44 }]),
    ];
    for (const options of cases) {
      const input = inputFor(width, height, options);
      const { area } = input;
      const at = smallZones(input);
      const { chrome, tabs: _tabs, playArea, ...zones } = at.zones;
      expect(inside(playArea!, area)).toBe(true);
      const boxes = payFlanks(
        zones.hand,
        at.tableWindow,
        Math.max(...[at.sides!.hero, at.sides!.villain].map(({ info }) => info.y + info.height)),
      );
      for (const box of boxes ? [boxes.words, boxes.buttons] : []) expect(inside(box, area)).toBe(true);
      expect(chrome.width).toBe(width);
      expect(zones.hand.width).toBeGreaterThanOrEqual(220);
      const { me: _me, villain: _villain, ...rest } = zones;
      // A table with too little room for four heroes scrolls, its piles going under the hand.
      const scrolls = at.contentHeight > at.tableWindow.height;
      const placed = Object.entries(rest).filter(
        (zone): zone is [string, Rect] => Boolean(zone[1]) && !(scrolls && /^(hand|actionBar)$/.test(zone[0])),
      );
      for (const [index, [name, rect]] of placed.entries()) {
        expect(inside(rect, area), name).toBe(true);
        expect(rect.width, name).toBeGreaterThan(40);
        for (const [other, against] of placed.slice(index + 1))
          expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
      }
      for (const side of [at.sides!.hero, at.sides!.villain])
        for (const rect of [zones.hand, zones.actionBar, at.basics!]) expect(rectsOverlap(side.info, rect)).toBe(false);
    }
  });
});
