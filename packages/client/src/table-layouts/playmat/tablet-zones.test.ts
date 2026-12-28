import { describe, expect, it } from "vitest";
import { besideOwner, layGroup, SCHEME_ASPECT, schemesPlaces } from "../../view/card-group.js";
import { CARD_ASPECT, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import type { OpenGroup } from "../../view/open-group.js";
import {
  ALLY_TILE,
  enemyTiles,
  playPlaces,
  restTiles,
  schemeTiles,
  TABLET_REST_TILE,
  tileRows,
} from "../../view/tile-rows.js";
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
  "side schemes": { group: "schemes", alone: false, sideways: true },
  minions: { group: "enemies", alone: true, sideways: false },
  "minions beside an attachment": { group: "enemies", alone: false, sideways: false },
  allies: { group: "ally", alone: false, sideways: false },
  upgrades: { group: "upgrade", alone: false, sideways: false },
  "upgrades alone in their row": { group: "upgrade", alone: true, sideways: false },
  supports: { group: "support", alone: false, sideways: false },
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

/** Everything that draws something of its own, as the tile drawers share the zones out. */
function drawn(at: ReturnType<typeof placed>, open: OpenGroup | null): [string, Rect][] {
  const { threat, villain, enemies, encounter, me, playArea, myPiles, team } = at.zones;
  const opened = at.opened?.rect ?? null;
  const own: Record<string, Rect | null> = { allies: null, rest: playArea! };
  if (rectsOverlap(playArea!, me!)) Object.assign(own, playPlaces(playArea!, me!, myPiles ?? null));
  // A row whose only group is out in the opened one draws nothing where it was (`tiles/hero.ts`, `enemies.ts`).
  if (open?.group === "ally") own["allies"] = null;
  if (opened && own["rest"] && rectsOverlap(own["rest"], opened)) own["rest"] = null;
  const emptied = open?.group === "enemies" && open.alone;
  const all = {
    threat,
    villain,
    enemies: emptied ? null : enemies,
    encounter,
    me,
    ...own,
    myPiles,
    team,
    opened,
  };
  return Object.entries(all).filter((one): one is [string, Rect] => !!one[1] && one[1].width > 0);
}

function clear(at: ReturnType<typeof placed>, open: OpenGroup | null, width: number, height: number): void {
  const zones = drawn(at, open);
  zones.forEach(([name, rect], index) => {
    expect(rect.x, name).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width, name).toBeLessThanOrEqual(width);
    expect(rect.y, name).toBeGreaterThanOrEqual(at.zones.chrome.y + at.zones.chrome.height);
    expect(rect.y + rect.height, name).toBeLessThanOrEqual(at.zones.hand.y);
    expect(rect.height, name).toBeGreaterThanOrEqual(40);
    for (const [other, against] of zones.slice(index + 1))
      expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
  });
  for (const pinned of [at.zones.hand, at.zones.actionBar]) {
    expect(pinned.y + pinned.height).toBeLessThanOrEqual(height);
  }
  expect(at.maxScroll).toBe(0);
}

/** Every scheme's threat, the villain's and each engaged minion's health, and each ally, all on screen. */
function numbersInView(at: ReturnType<typeof placed>, open: OpenGroup | null): void {
  const { threat, villain, enemies, me, playArea, myPiles } = at.zones;
  const inside = (slot: Rect, area: Rect) =>
    slot.x >= area.x && slot.x + slot.width <= area.x + area.width + 1 && slot.y + slot.height <= area.y + area.height;
  expect(villain!.width).toBeGreaterThanOrEqual(80);
  expect(villain!.height).toBeGreaterThanOrEqual(80);
  const schemes = schemeTiles(threat!, 1, open?.group === "schemes" ? 0 : 6, at.schemesAcross === true);
  expect(schemes.sides.scrolls).toBe(false);
  for (const slot of [...schemes.mains.slots, ...schemes.sides.slots]) expect(inside(slot, threat!)).toBe(true);
  if (open?.group !== "enemies") {
    const minions = enemyTiles(enemies!, 6, 1);
    expect(minions.rows.scrolls).toBe(false);
    for (const slot of minions.rows.slots) expect(inside(slot, enemies!)).toBe(true);
  }
  if (open?.group !== "ally") {
    const allies = rectsOverlap(playArea!, me!) ? playPlaces(playArea!, me!, myPiles ?? null).allies : playArea!;
    const rows = tileRows(allies, 3, ALLY_TILE);
    expect(rows.scrolls).toBe(false);
    for (const slot of rows.slots) expect(inside(slot, allies)).toBe(true);
  }
}

describe.each(TABLETS)("Playmat on an upright tablet, %i by %i", (width, height) => {
  it("lays picture tiles that can open, with nothing over anything else or off the screen", () => {
    for (const playerCount of [1, 4]) {
      const at = placed(width, height, { playerCount });
      expect(at.pictureTiles).toBe(true);
      expect(at.opensGroups).toBe(true);
      expect(at.opened).toBeUndefined();
      clear(at, null, width, height);
      numbersInView(at, null);
    }
  });

  it.each(Object.entries(OPENED))(
    "opens %s into a row of its own with every number still in view",
    (_name, openGroup) => {
      for (const [playerCount, side] of [[1], [4], [1, "right"]] as const) {
        const rest = placed(width, height, { playerCount }, side);
        const at = placed(width, height, { playerCount, openGroup }, side);
        const row = at.opened!.rect;
        expect(at.opened!.group).toBe(openGroup.group);
        // Large whole cards: taller than any of its tiles were, and most of the mat's width.
        expect(row.height).toBeGreaterThanOrEqual(openGroup.sideways ? 150 : 200);
        expect(row.width).toBeGreaterThanOrEqual(width * 0.8);
        expect(at.zones.hand.height).toBeLessThan(rest.zones.hand.height);
        clear(at, openGroup, width, height);
        numbersInView(at, openGroup);
      }
    },
  );

  it("keeps an opened group on its own side's mat", () => {
    for (const openGroup of Object.values(OPENED)) {
      const at = placed(width, height, { playerCount: 1, openGroup });
      const villains = openGroup.group === "schemes" || openGroup.group === "enemies";
      const mats = matRects(at);
      expect(rectsOverlap(mats.villain!, mats.hero!)).toBe(false);
      expect(rectsOverlap(at.opened!.rect, villains ? mats.villain! : mats.hero!)).toBe(true);
      expect(rectsOverlap(at.opened!.rect, villains ? mats.hero! : mats.villain!)).toBe(false);
    }
  });

  it("opens nothing while a villain phase takes the room", () => {
    const options: LayoutOptions = {
      playerCount: 1,
      openGroup: OPENED["upgrades"]!,
      villainFoot: 240,
    };
    const at = placed(width, height, options);
    expect(at.opened).toBeUndefined();
    expect(at.opensGroups).toBeUndefined();
  });

  it("lays upgrades and supports apart under their headings once they cannot all lie large", () => {
    const at = placed(width, height, { playerCount: 1 });
    const { playArea, me, myPiles } = at.zones;
    const room = rectsOverlap(playArea!, me!) ? playPlaces(playArea!, me!, myPiles ?? null).rest : playArea!;
    const groups = [
      { kind: "upgrade", count: 9 },
      { kind: "support", count: 6 },
    ] as const;
    expect(restTiles(room, groups, true, false, TABLET_REST_TILE).mode).toBe("groups");
  });
});

describe.each(WIDE)("Playmat on a wide table, %i by %i", (width, height) => {
  const cases: readonly (readonly [string, OpenGroup | null])[] = [
    ["nothing", null],
    ...Object.entries(OPENED),
    ["what is attached to the villain", { group: "attached", alone: false, sideways: false }],
    ["what is attached to a minion", { group: "on:m1", alone: false, sideways: false }],
  ];

  it.each(cases)("with %s out keeps every zone apart, and room for every number", (_name, openGroup) => {
    for (const playerCount of [1, 4])
      for (const side of [undefined, "right"] as const) {
        const at = placed(width, height, { playerCount, ...(openGroup ? { openGroup } : {}) }, side);
        expect(at.cardGroups).toEqual({ opens: true });
        clear(at, null, width, height);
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
