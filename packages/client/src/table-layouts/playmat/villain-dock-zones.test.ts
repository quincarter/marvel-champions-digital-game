import { describe, expect, it } from "vitest";
import { formFactorFor, isShortTable, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { VILLAIN_SHORT_DOCK } from "../../view/loose-villain-panel-layout.js";
import {
  openDockGrow,
  openDockHeight,
  villainBandOptions,
  villainDockWidthFor,
  villainPresentationFor,
} from "../../view/villain-dock.js";
import { playPlaces } from "../../view/tile-rows.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";

const onPhone = currentTableLayout();
const playmat = playmatLayout();

// The last number is the least a mat's card may be: 120 px, but 100 on the smallest upright tablet, where the short
// dock leaves no more without making the table scroll.
const SCREENS: readonly (readonly [string, number, number, "beside" | "foot", number])[] = [
  ["desktop", 1440, 900, "beside", 120],
  ["tablet sideways", 1180, 820, "beside", 120],
  ["tablet upright", 820, 1180, "foot", 120],
  ["small tablet upright", 768, 1024, "foot", 100],
];

describe.each(SCREENS)("the table while the villain phase is docked: %s", (_name, width, height, side, floor) => {
  const viewport: Rect = { x: 0, y: 0, width, height };

  it.each([1, 2, 3, 4])(`keeps clear of the panel, no card under ${floor} tall, %i seats`, (playerCount) => {
    expect(playmat.villainPhase!(formFactorFor(width, height), isShortTable(viewport))).toBe(side);
    // The band asks the layout in use what it wants of this screen.
    useTableLayout("playmat", playmat);
    const options: LayoutOptions = {
      playerCount,
      ...(side === "beside" ? { villainDock: villainDockWidthFor(width) } : villainBandOptions(viewport, 0)),
    };
    try {
      const at = boardLayout(viewport, options);
      if (side === "beside")
        expect(at.tableWindow.x + at.tableWindow.width).toBeLessThanOrEqual(width - options.villainDock!);
      else {
        // The short dock, with the whole table above it.
        expect(at.villainFoot?.height).toBe(VILLAIN_SHORT_DOCK);
        expect(at.maxScroll).toBe(0);
        for (const pinned of [at.tableWindow, at.zones.hand, at.zones.actionBar])
          expect(pinned.y + pinned.height).toBeLessThanOrEqual(at.villainFoot!.y);
      }
      const { villain, enemies, me, playArea, myPiles, threat, encounter } = at.zones;
      // A table of tiles lays the hero inside the play area: its parts are what must not meet.
      const own = rectsOverlap(playArea!, me!)
        ? Object.values(playPlaces(playArea!, me!, myPiles ?? null))
        : [playArea!];
      const mats = [villain!, enemies!, me!, ...own, threat!, encounter!];
      mats.forEach((rect, index) => {
        expect(rect.height).toBeGreaterThanOrEqual(floor);
        for (const other of mats.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
      });
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });
});

describe.each([
  ["iPhone SE", 375, 667],
  ["Pixel", 412, 924],
  ["iPhone SE sideways", 667, 375],
  ["Pixel sideways", 924, 412],
  ["the smallest phone sideways", 640, 360],
  ["a low phone sideways", 860, 360],
  ["a TV in couch mode at 200%", 960, 540],
  ["a TV in couch mode at a saved 300%", 889, 500],
])("the table while the villain phase is docked on a phone: %s", (_name, width, height) => {
  const viewport: Rect = { x: 0, y: 0, width, height };

  it.each([1, 2, 3, 4])("shows every zone at once over the dock, the hand below them all, %i seats", (playerCount) => {
    useTableLayout("playmat", playmat);
    try {
      const at = boardLayout(viewport, { playerCount, ...villainBandOptions(viewport, 0) });
      expect(at.maxScroll).toBe(0);
      expect(at.zones.hand.y + at.zones.hand.height).toBeLessThanOrEqual(at.villainFoot!.y);
      const { villain, enemies, me, playArea, threat, encounter, hand, team } = at.zones;
      expect(team !== null).toBe(playerCount > 1);
      const zones = [villain!, enemies!, playArea!, threat!, encounter!, hand, ...(team ? [team] : [])];
      zones.forEach((rect, index) => {
        // The least a minion's picture tile needs to say its numbers.
        expect(rect.height).toBeGreaterThanOrEqual(rect === team ? 52 : 56);
        for (const other of zones.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
      });
      expect(me!.height).toBeGreaterThanOrEqual(56);
      // Opened for more, the dock takes the rest from the hand: the minions' health is never under it.
      const opened = boardLayout(viewport, { playerCount, ...villainBandOptions(viewport, openDockGrow(viewport)) });
      expect(opened.villainFoot?.height).toBe(openDockHeight(viewport));
      expect(opened.maxScroll).toBe(0);
      expect(opened.zones.enemies!.height).toBeGreaterThanOrEqual(56);
      expect(opened.zones.hand.height).toBeGreaterThanOrEqual(30);
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });
});

it.each([
  [667, 331],
  [740, 310],
])("still opens for more on a phone as low as %i by %i", (width, height) => {
  const viewport: Rect = { x: 0, y: 0, width, height };
  useTableLayout("playmat", playmat);
  try {
    const opened = boardLayout(viewport, { playerCount: 1, ...villainBandOptions(viewport, openDockGrow(viewport)) });
    expect(opened.villainFoot!.height).toBeGreaterThanOrEqual(120);
    // The price is a table that scrolls by less than a row.
    expect(opened.maxScroll).toBeLessThanOrEqual(36);
  } finally {
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
  }
});

const SHORT = [
  ["a TV in couch mode at 200%", 960, 540],
  ["a TV in couch mode at a saved 300%", 889, 500],
] as const;

const DOCKED: readonly (readonly [string, number, number])[] = [
  ...SCREENS.filter((screen) => screen[3] === "foot").map(([name, width, height]) => [name, width, height] as const),
  ...SHORT,
];

describe.each(DOCKED)("the dock opened for its details: %s", (_n, width, height) => {
  const viewport: Rect = { x: 0, y: 0, width, height };

  it.each([1, 2, 3, 4])("leaves the whole table and the hand above it, %i seats", (playerCount) => {
    useTableLayout("playmat", playmat);
    try {
      const at = boardLayout(viewport, { playerCount, ...villainBandOptions(viewport, openDockGrow(viewport)) });
      expect(at.villainFoot?.height).toBe(openDockHeight(viewport));
      expect(at.maxScroll).toBe(0);
      for (const pinned of [at.tableWindow, at.zones.hand])
        expect(pinned.y + pinned.height).toBeLessThanOrEqual(at.villainFoot!.y);
      expect(rectsOverlap(at.tableWindow, at.zones.hand)).toBe(false);
      // Smaller than the short dock's, and still a card that can be read and pressed.
      expect(at.zones.me!.height).toBeGreaterThanOrEqual(80);
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });
});

describe("a landscape table too narrow for the panel beside it", () => {
  const presentation = (width: number, height: number, guided = false) =>
    villainPresentationFor({ size: { width, height }, dockTable: true, recap: false, peeking: false, guided });

  it.each([
    [800, 620],
    [940, 700],
  ])("has the phase along its foot, with all the enemies' width kept, %ix%i", (width, height) => {
    useTableLayout("playmat", playmat);
    try {
      const viewport: Rect = { x: 0, y: 0, width, height };
      expect(presentation(width, height)).toBe("band");
      expect(presentation(width, height, true)).toBe("full");
      const at = boardLayout(viewport, { playerCount: 1, ...villainBandOptions(viewport, 0) });
      expect(at.maxScroll).toBe(0);
      expect(at.zones.enemies!.width).toBeGreaterThanOrEqual(200);
      expect(at.zones.me!.height).toBeGreaterThanOrEqual(110);
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });

  it("gives a lesson the whole screen on an 11 inch tablet's low page, where the phase docks beside the table", () => {
    useTableLayout("playmat", playmat);
    try {
      expect(presentation(1130, 585)).toBe("rail");
      expect(presentation(1130, 585, true)).toBe("full");
      expect(presentation(1180, 820, true)).toBe("rail");
      // An upright phone is as low, and its dock lies along the foot, clear of the guide.
      expect(presentation(320, 568, true)).toBe("band");
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });

  it("gives a lesson the whole screen in a square window too", () => {
    useTableLayout("playmat", playmat);
    try {
      expect(presentation(800, 800)).toBe("band");
      expect(presentation(800, 800, true)).toBe("full");
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });

  it.each([
    [1024, 768],
    [1200, 751],
    [1440, 900],
  ])("keeps the panel at its side where the table has the room, %ix%i", (width, height) => {
    useTableLayout("playmat", playmat);
    try {
      expect(presentation(width, height)).toBe("rail");
      expect(presentation(width, height, true)).toBe("rail");
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone);
    }
  });
});
