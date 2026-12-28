import { describe, expect, it } from "vitest";
import { besideOwner, layGroup, SCHEME_ASPECT, schemesPlaces } from "../../view/card-group.js";
import { CARD_ASPECT, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import type { OpenGroup } from "../../view/open-group.js";
import { playPlaces } from "../../view/tile-rows.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { holdLayoutOptions } from "../stored-options.js";
import { playmatLayout } from "./playmat-layout.js";
import { matRects } from "./playmat-zones.js";

const standing = currentTableLayout();
const playmat = playmatLayout();

const TABLETS: readonly (readonly [number, number])[] = [
  [820, 1180],
  [768, 1024],
];
/** Tablets held sideways and desktops: their groups fan out where they lie. */
const WIDE: readonly (readonly [number, number])[] = [
  [1024, 768],
  [1180, 820],
  [1440, 900],
  [1920, 1080],
];

const OPENED: Readonly<Record<string, OpenGroup>> = {
  "side schemes": { group: "schemes", sideways: true },
  minions: { group: "enemies", sideways: false },
  allies: { group: "ally", sideways: false },
  upgrades: { group: "upgrade", sideways: false },
  supports: { group: "support", sideways: false },
};

function placed(width: number, height: number, options: LayoutOptions, side?: "right") {
  useTableLayout("playmat", playmat);
  holdLayoutOptions(side ? { playmat: { schemes: side } } : {});
  try {
    return boardLayout({ x: 0, y: 0, width, height }, options);
  } finally {
    holdLayoutOptions({});
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, standing);
  }
}

/** Every zone that draws something of its own, and the opened row. */
function drawn(at: ReturnType<typeof placed>): [string, Rect][] {
  const { threat, villain, enemies, encounter, me, playArea, myPiles, team } = at.zones;
  const own: Record<string, Rect | null> = { rest: playArea! };
  if (rectsOverlap(playArea!, me!)) Object.assign(own, playPlaces(playArea!, me!, myPiles ?? null));
  const row = at.opened?.rect ?? null;
  // Under the hero starts under the row (`tiles/hero.ts`).
  if (row && own["rest"] && rectsOverlap(own["rest"], row)) {
    const y = row.y + row.height + 6;
    own["rest"] = { ...own["rest"], y, height: own["rest"].y + own["rest"].height - y };
  }
  const all = { threat, villain, enemies, encounter, me, ...own, myPiles, team, row };
  return Object.entries(all).filter((one): one is [string, Rect] => !!one[1] && one[1].width > 0);
}

function clear(at: ReturnType<typeof placed>, width: number, height: number): void {
  // The play area spans the row, and the allies beside the hero may end under it.
  const zones = drawn(at).filter(([name]) => name !== "allies" || !at.opened);
  zones.forEach(([name, rect], index) => {
    expect(rect.x, name).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width, name).toBeLessThanOrEqual(width);
    expect(rect.y, name).toBeGreaterThanOrEqual(at.zones.chrome.y + at.zones.chrome.height);
    expect(rect.y + rect.height, name).toBeLessThanOrEqual(at.zones.hand.y);
    expect(rect.height, name).toBeGreaterThanOrEqual(40);
    for (const [other, against] of zones.slice(index + 1))
      expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
  });
  for (const pinned of [at.zones.hand, at.zones.actionBar])
    expect(pinned.y + pinned.height).toBeLessThanOrEqual(height);
  expect(at.maxScroll).toBe(0);
}

describe.each(TABLETS)("Playmat on an upright tablet, %i by %i", (width, height) => {
  it("lays picture tiles in groups, with nothing over anything else or off the screen", () => {
    for (const playerCount of [1, 4]) {
      const at = placed(width, height, { playerCount });
      expect(at.pictureTiles).toBe(true);
      expect(at.cardGroups).toEqual({ opens: true });
      expect(at.opened).toBeUndefined();
      clear(at, width, height);
    }
  });

  it.each(Object.entries(OPENED))("gives %s a row under the schemes, the hand as it was", (_name, openGroup) => {
    for (const [playerCount, side] of [[1], [4], [1, "right"]] as const) {
      const rest = placed(width, height, { playerCount }, side);
      const at = placed(width, height, { playerCount, openGroup }, side);
      const row = at.opened!.rect;
      expect(at.opened!.group).toBe(openGroup.group);
      expect(row.height).toBeGreaterThanOrEqual(openGroup.sideways ? 150 : 170);
      expect(row.width).toBeGreaterThanOrEqual(width * 0.8);
      expect(row.y).toBeGreaterThanOrEqual(at.zones.threat!.y + at.zones.threat!.height);
      expect(at.zones.hand).toEqual(rest.zones.hand);
      expect(at.zones.threat).toEqual(rest.zones.threat);
      clear(at, width, height);
    }
  });

  it("keeps the two mats apart with a group out", () => {
    for (const openGroup of Object.values(OPENED)) {
      const mats = matRects(placed(width, height, { playerCount: 1, openGroup }));
      expect(rectsOverlap(mats.villain!, mats.hero!)).toBe(false);
    }
  });

  it("opens nothing while a villain phase takes the room", () => {
    const at = placed(width, height, { playerCount: 1, openGroup: OPENED["upgrades"]!, villainFoot: 240 });
    expect(at.opened).toBeUndefined();
    expect(at.cardGroups).toEqual({ opens: false });
  });
});

describe.each(WIDE)("Playmat on a wide table, %i by %i", (width, height) => {
  const cases: readonly (readonly [string, OpenGroup | null])[] = [
    ["nothing", null],
    ...Object.entries(OPENED),
    ["what is attached to the villain", { group: "attached", sideways: false }],
    ["what is attached to a minion", { group: "on:m1", sideways: false }],
  ];

  it.each(cases)("with %s out keeps every zone apart, and room for every number", (_name, openGroup) => {
    for (const playerCount of [1, 4])
      for (const side of [undefined, "right"] as const) {
        const at = placed(width, height, { playerCount, ...(openGroup ? { openGroup } : {}) }, side);
        expect(at.cardGroups).toEqual({ opens: true });
        clear(at, width, height);
        const { threat, villain, enemies } = at.zones;
        expect(villain!.width).toBeGreaterThanOrEqual(110);
        const under = (area: Rect): Rect => ({ ...area, y: area.y + 18, height: area.height - 18 });
        const minions = under(besideOwner(enemies!, 2, 5).rest!);
        const own = openGroup?.group.startsWith("on:") ? minions : under(enemies!);
        const schemes = under(
          schemesPlaces(threat!, {
            mains: 1,
            sides: 4,
            sidesOpen: openGroup?.group === "schemes",
            small: openGroup !== null && openGroup.group !== "schemes",
          }).sides!,
        );
        for (const [area, count, aspect, group] of [
          [own, 6, CARD_ASPECT, "enemies"],
          [schemes, 4, SCHEME_ASPECT, "schemes"],
        ] as const) {
          const opened = openGroup?.group === group;
          const { cards } = layGroup(area, { count, front: 0, aspect, numbered: true, readable: 96, opened });
          for (const { shown } of cards) {
            expect(shown.width).toBeGreaterThanOrEqual(36);
            expect(shown.height).toBeGreaterThanOrEqual(36);
            expect(shown.x + shown.width).toBeLessThanOrEqual(area.x + area.width + 1);
          }
        }
      }
  });

  it("gives an opened group more of its mat than it had, and leaves the other mat as it was", () => {
    const rest = placed(width, height, { playerCount: 1 });
    for (const [name, zone] of [
      ["minions", "enemies"],
      ["side schemes", "threat"],
    ] as const) {
      const at = placed(width, height, { playerCount: 1, openGroup: OPENED[name]! });
      expect(at.zones[zone]!.width).toBeGreaterThan(rest.zones[zone]!.width * 1.2);
      expect(at.zones.playArea).toEqual(rest.zones.playArea);
      expect(at.zones.hand).toEqual(rest.zones.hand);
    }
  });

  it("opens nothing while a villain phase takes the room", () => {
    const at = placed(width, height, { playerCount: 1, openGroup: OPENED["minions"]!, villainBand: { tall: true } });
    expect(at.cardGroups).toEqual({ opens: false });
  });
});
