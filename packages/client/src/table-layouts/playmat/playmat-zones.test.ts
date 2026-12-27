import { afterEach, describe, expect, it } from "vitest";
import { formFactorFor, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { transportLayout } from "../../view/replay-transport-model.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout, currentTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";
import type { PlaceInput } from "../table-layout.js";
import { playmatLayout } from "./playmat-layout.js";
import { matRects } from "./playmat-zones.js";

const onPhone = currentTableLayout();
const playmat = playmatLayout(onPhone);

const SCREENS: readonly (readonly [string, number, number])[] = [
  ["desktop", 1440, 900],
  ["wide desktop", 3440, 1440],
  ["short desktop", 1280, 720],
  ["tablet sideways", 1180, 820],
  ["small tablet sideways", 1024, 768],
  ["tablet upright", 820, 1180],
  ["small tablet upright", 768, 1024],
];

function inputFor(width: number, height: number, options: LayoutOptions): PlaceInput {
  const viewport: Rect = { x: 0, y: 0, width, height };
  const left = options.guideRail?.width ?? 0;
  const { activeTab: _tab, ...rest } = options;
  return {
    formFactor: formFactorFor(width, height),
    viewport,
    area: { ...viewport, x: left, width: width - left - (options.villainDock ?? 0) },
    options: rest,
  };
}

describe.each(SCREENS)("the cards on the two mats: %s", (_name, width, height) => {
  const formFactor = formFactorFor(width, height);
  const cases = Object.entries({ ...LAYOUT_CASES, "mission area": { playerCount: 1, scenarioArea: true } }).filter(
    ([, options]) => isPlayed(formFactor, options),
  );

  it.each(cases)("lays no zone over another or off the table: %s", (_case, options) => {
    const input = inputFor(width, height, options);
    const { area } = input;
    const at = playmat.place(input);
    const { chrome: _chrome, hand, actionBar, ...rest } = at.zones;
    const table = Object.entries(rest).filter((zone): zone is [string, Rect] => zone[1] !== null);
    const pinned: [string, Rect][] = [
      ["hand", hand],
      ["actionBar", actionBar],
      ["basics", at.basics!],
    ];
    for (const group of [table, pinned]) {
      group.forEach(([name, rect], index) => {
        expect(rect.width, name).toBeGreaterThan(30);
        expect(rect.x, name).toBeGreaterThanOrEqual(area.x);
        expect(rect.x + rect.width, name).toBeLessThanOrEqual(area.x + area.width);
        for (const [other, against] of group.slice(index + 1))
          expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
      });
    }
    for (const [name, rect] of table) {
      expect(rect.height, name).toBeGreaterThan(50);
      expect(rect.y, name).toBeGreaterThanOrEqual(at.tableWindow.y);
      expect(rect.y + rect.height - at.tableWindow.y, name).toBeLessThanOrEqual(at.contentHeight);
    }
  });
});

it.each(SCREENS)("gives no row of cards less room at a larger card size: %s", (_name, width, height) => {
  const at = (cardScale: number) => playmat.place(inputFor(width, height, { playerCount: 2, cardScale })).zones;
  const standard = at(1);
  for (const scale of [1.25, 1.5])
    for (const name of ["threat", "villain", "enemies", "me"] as const) {
      expect(at(scale)[name]!.width, name).toBeGreaterThanOrEqual(standard[name]!.width);
      expect(at(scale)[name]!.height, name).toBeGreaterThan(standard[name]!.height);
    }
  // The play area gives up only what the hero's card took.
  for (const scale of [1.25, 1.5]) {
    const taken = at(scale).me!.width - standard.me!.width;
    expect(at(scale).playArea!.width).toBe(standard.playArea!.width - taken);
    expect(at(scale).playArea!.height).toBeGreaterThan(standard.playArea!.height);
  }
});

it.each(SCREENS)("grows the hero's card with the card size, beside three full cards: %s", (_name, width, height) => {
  const at = (cardScale: number) => playmat.place(inputFor(width, height, { playerCount: 1, cardScale })).zones;
  const standard = at(1).me!.width;
  for (const scale of [1.25, 1.5, 2]) {
    const { me, playArea } = at(scale);
    expect(me!.width).toBeLessThanOrEqual(Math.round(standard * 1.25));
    if (me!.width > standard) expect(playArea!.width).toBeGreaterThanOrEqual(me!.width * 3);
  }
});

it("widens the hero's card on a desktop", () => {
  const at = (cardScale: number) => playmat.place(inputFor(1440, 900, { playerCount: 1, cardScale })).zones.me!.width;
  expect(at(1.5)).toBeGreaterThan(at(1) * 1.1);
});

it("gives a scenario's own area room under the enemies on an upright tablet, and scrolls to it", () => {
  const plain = playmat.place(inputFor(768, 1024, { playerCount: 1 }));
  const mission = playmat.place(inputFor(768, 1024, { playerCount: 1, scenarioArea: true }));
  // A mission area's strip is 150 tall at the least, and the enemies keep the row they had above it.
  expect(mission.zones.enemies!.height - plain.zones.enemies!.height).toBeGreaterThanOrEqual(150);
  expect(mission.contentHeight).toBeGreaterThan(mission.tableWindow.height);
});

it.each([
  ["upright", 375, 667],
  ["sideways", 860, 360],
])("leaves a phone held %s to the layout it is handed", (_way, width, height) => {
  const input = inputFor(width, height, { playerCount: 2 });
  expect(playmat.place(input)).toEqual(onPhone.place(input));
});

it.each([
  [1440, 900],
  [1180, 820],
  [1024, 768],
  [820, 1180],
])("gives a replay's controls a foot of their own at %i by %i", (width, height) => {
  const input = inputFor(width, height, { playerCount: 2, replay: true });
  const at = playmat.place(input);
  const bar = at.zones.actionBar;
  const layout = transportLayout(bar);
  const controls: [string, Rect][] = [...layout.controls, ["seek", layout.seek]];
  controls.forEach(([name, rect], index) => {
    expect(rect.x, name).toBeGreaterThanOrEqual(bar.x);
    expect(rect.x + rect.width, name).toBeLessThanOrEqual(bar.x + bar.width);
    for (const [other, against] of controls.slice(index + 1))
      expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
  });
  for (const rect of [at.zones.hand, at.basics])
    if (rect)
      expect(rectsOverlap(rect, { ...bar, y: layout.banner.y, height: bar.height + layout.banner.height })).toBe(false);
  expect(bar.y + bar.height).toBe(input.area.y + input.area.height);
});

describe("the mats", () => {
  const screen = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
  afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

  it.each(SCREENS)("lie side by side under their own cards alone: %s", async (_name, width, height) => {
    await chooseTableLayout("playmat");
    for (const options of [{ playerCount: 1 }, { playerCount: 4 }, { playerCount: 2, cardScale: 1.5 }]) {
      const { villain, hero } = matRects(boardLayout(screen(width, height), options));
      expect(rectsOverlap(villain!, hero!)).toBe(false);
      for (const mat of [villain!, hero!]) {
        expect(mat.x).toBeGreaterThanOrEqual(0);
        expect(mat.x + mat.width).toBeLessThanOrEqual(width);
      }
    }
  });

  it("are gone while the open log covers an upright tablet", async () => {
    await chooseTableLayout("playmat");
    const layout = boardLayout(screen(820, 1180), { playerCount: 1, activeTab: "log" });
    expect(matRects(layout)).toEqual({ villain: null, hero: null });
  });
});
