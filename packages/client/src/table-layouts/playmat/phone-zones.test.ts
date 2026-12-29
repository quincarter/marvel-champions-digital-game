import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formFactorFor, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";
import { holdTableDensity } from "../../view/table-density.js";
import { transportLayout } from "../../view/replay-transport-model.js";
import type { PlaceInput } from "../table-layout.js";
import { playPlaces } from "../../view/tile-rows.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";
import { matRects } from "./playmat-zones.js";

const atRest = currentTableLayout();
const playmat = playmatLayout();
const PHONES: readonly (readonly [string, number, number])[] = [
  ["iPhone SE", 375, 667],
  ["iPhone SE sideways", 667, 375],
  ["Pixel", 412, 924],
  ["Pixel sideways", 924, 412],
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
  return { formFactor: formFactorFor(width, height), viewport, area: viewport, options };
}

describe.each(PHONES)("the two mats on a phone: %s", (_name, width, height) => {
  const cases = Object.entries(LAYOUT_CASES).filter(([, options]) => isPlayed(formFactorFor(width, height), options));

  it.each(cases)("shows every zone at once, none over another: %s", (_case, options) => {
    const at = playmat.place(inputFor(width, height, options));
    const { chrome, tabs, playArea, me, myPiles, hand, actionBar, team, threat, villain, enemies, encounter } =
      at.zones;
    expect(tabs).toBeNull();
    const own = playPlaces(playArea!, me!, myPiles!);
    const table = { threat, villain, enemies, encounter, me, allies: own.allies, rest: own.rest, myPiles, team };
    const zones = Object.entries(table).filter((zone): zone is [string, Rect] => zone[1] !== null);
    zones.forEach(([name, rect], index) => {
      expect(rect.width, name).toBeGreaterThan(36);
      expect(rect.height, name).toBeGreaterThan(36);
      expect(rect.x, name).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width, name).toBeLessThanOrEqual(width);
      expect(rect.y, name).toBeGreaterThanOrEqual(chrome.y + chrome.height);
      expect(rect.y + rect.height - at.tableWindow.y, name).toBeLessThanOrEqual(at.contentHeight);
      for (const [other, against] of zones.slice(index + 1))
        expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
    });
    const pinned = [hand, actionBar, ...(at.basics ? [at.basics] : [])].filter((rect) => rect.height > 0);
    pinned.forEach((rect, index) => {
      expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      for (const against of pinned.slice(index + 1)) expect(rectsOverlap(rect, against)).toBe(false);
    });
  });

  it("keeps the place a question is asked at with the mission card or the log open", () => {
    useTableLayout("playmat", playmat);
    try {
      const viewport = { x: 0, y: 0, width, height };
      const { askedCorner } = boardLayout(viewport, { playerCount: 1 });
      const open = boardLayout(viewport, { playerCount: 1, activeTab: "log" });
      expect(askedCorner).toBeDefined();
      expect(open.askedCorner).toEqual(askedCorner);
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, atRest);
    }
    expect(boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 }).askedCorner).toBeUndefined();
  });

  it.each([1, 4])("lays its two mats apart, on the screen and clear of the title bar, %i seats", (playerCount) => {
    useTableLayout("playmat", playmat);
    try {
      const at = boardLayout({ x: 0, y: 0, width, height }, { playerCount });
      const { villain, hero } = matRects(at);
      expect(rectsOverlap(villain!, hero!)).toBe(false);
      for (const mat of [villain!, hero!]) {
        expect(mat.x).toBeGreaterThanOrEqual(0);
        expect(mat.x + mat.width).toBeLessThanOrEqual(width);
        expect(mat.y).toBeGreaterThanOrEqual(at.zones.chrome.y + at.zones.chrome.height);
      }
    } finally {
      useTableLayout(DEFAULT_TABLE_LAYOUT_ID, atRest);
    }
  });

  it.each([1, 2, 4])(
    "a watched replay of %i players has its controls on the screen and its hand above them, with nothing to scroll",
    (playerCount) => {
      const at = playmat.place(inputFor(width, height, { playerCount, replay: true }));
      const bar = at.zones.actionBar;
      const { controls, seek, banner } = transportLayout(bar, {
        titleBar: width < height ? { ...at.zones.chrome, height: 36 } : null,
      });
      for (const [name, rect] of [...controls, ["seek", seek] as const]) {
        expect(rect.x, name).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width, name).toBeLessThanOrEqual(width);
        expect(rect.y + rect.height, name).toBeLessThanOrEqual(height);
      }
      expect(at.basics?.height ?? 0, "none of the player's own buttons").toBe(0);
      expect(at.zones.hand.y + at.zones.hand.height).toBeLessThanOrEqual(banner.y);
      expect(at.contentHeight).toBeLessThanOrEqual(at.tableWindow.height + 1);
    },
  );

  it.each([1, 1.25, 1.5])("stands on one screen in a game of one player, at card size %d", (cardScale) => {
    const at = playmat.place(inputFor(width, height, { playerCount: 1, cardScale }));
    expect(at.contentHeight).toBeLessThanOrEqual(at.tableWindow.height + 1);
  });
});

it("keeps room for the hand on a short table between a lesson's guide and an open log", () => {
  for (const [width, height] of [
    [960, 540],
    [889, 500],
  ] as const) {
    const options: LayoutOptions = { playerCount: 1, guideRail: { side: "left", width: 300 }, villainDock: 360 };
    const at = playmat.place({
      ...inputFor(width, height, options),
      area: { x: 300, y: 0, width: width - 660, height },
    });
    // Without its caption (`scenes/board/hand.ts`), so all of it is the cards'.
    expect(at.zones.hand.width).toBeGreaterThan(80);
  }
});

it.each([
  [960, 540],
  [889, 500],
])("asks a short table's questions inside the room a lesson's guide and a log leave it, %ix%i", (width, height) => {
  useTableLayout("playmat", playmat);
  try {
    const asked: readonly LayoutOptions[] = [
      { playerCount: 1 },
      { playerCount: 1, guideRail: { side: "left", width: 281 } },
      { playerCount: 1, villainDock: 360 },
    ];
    for (const options of asked) {
      const at = boardLayout({ x: 0, y: 0, width, height }, options);
      const { box } = at.targetFoot!;
      expect([box.x, box.width]).toEqual([at.tableWindow.x, at.tableWindow.width]);
    }
  } finally {
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, atRest);
  }
});

it("stands the two piles side by side where the villain phase leaves them too little height", () => {
  // The villain phase's dock comes off the foot of the area the table is placed in.
  const at = (villainFoot: number) => {
    const input = inputFor(375, 667, { playerCount: 1, villainFoot });
    return playmat.place({ ...input, area: { ...input.area, height: 667 - villainFoot } }).zones.myPiles!;
  };
  const [roomy, squeezed] = [at(1), at(264)];
  expect(squeezed.height).toBeLessThan(60);
  expect(squeezed.width, "each still wide enough for its name and count").toBeGreaterThanOrEqual(roomy.width * 2);
});

it("stacks its mats where a lesson's guide and the log leave a tablet at the Tablet density no room beside", () => {
  const { zones, contentHeight, tableWindow } = playmat.place({
    ...inputFor(1024, 768, { playerCount: 1 }),
    area: { x: 300, y: 0, width: 355, height: 768 },
  });
  expect(zones.me!.y).toBeGreaterThan(zones.enemies!.y);
  expect(zones.me!.width).toBeGreaterThan(90);
  expect(zones.chrome.height).toBe(44);
  expect(contentHeight).toBeLessThanOrEqual(tableWindow.height);
});
