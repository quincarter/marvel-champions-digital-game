import { afterEach, describe, expect, it } from "vitest";
import { formFactorFor, isShortTable, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { transportLayout } from "../../view/replay-transport-model.js";
import { playPlaces } from "../../view/tile-rows.js";
import type { Zones } from "../../view/layout.js";
import { boardLayout, standardZonesOf, tableScaleOf } from "../board-layout.js";
import { loosePlayAreaLayout } from "../../view/loose-play-area.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";
import type { PlaceInput } from "../table-layout.js";
import { playmatLayout } from "./playmat-layout.js";
import { matRects } from "./playmat-zones.js";

const playmat = playmatLayout();

const SCREENS: readonly (readonly [string, number, number])[] = [
  ["desktop", 1440, 900],
  ["wide desktop", 3440, 1440],
  ["short desktop", 1280, 720],
  ["tablet sideways", 1180, 820],
  ["small tablet sideways", 1024, 768],
  ["an 11 inch tablet in a browser", 1130, 585],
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

/** A table of tiles lays the hero and the piles inside the play area: the parts of it are what must not meet. */
function apartZones<T extends Partial<Zones>>(zones: T) {
  const { playArea, me, myPiles } = zones;
  if (!playArea || !me || !rectsOverlap(playArea, me)) return zones;
  const { allies, rest } = playPlaces(playArea, me, myPiles ?? null);
  const { playArea: _all, ...others } = zones;
  return { ...others, allies, rest };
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
    const table = Object.entries(apartZones(rest)).filter((zone): zone is [string, Rect] => zone[1] !== null);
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

const desktops = SCREENS.filter(([, width, height]) => formFactorFor(width, height) === "desktop");
const scrolling = SCREENS.filter((screen) => !desktops.includes(screen));

it.each(desktops)("keeps the whole table on screen at every card size: %s", (_name, width, height) => {
  const at = (cardScale: number) => playmat.place(inputFor(width, height, { playerCount: 2, cardScale }));
  const standard = at(1);
  for (const scale of [1.25, 1.5, 2]) {
    const placed = at(scale);
    expect(placed.contentHeight).toBeLessThanOrEqual(placed.tableWindow.height);
    // Nothing moves or shrinks: the larger hand hangs further off the screen.
    expect(placed.zones).toEqual(standard.zones);
  }
});

it.each(scrolling)("gives no row of cards less room at a larger card size: %s", (_name, width, height) => {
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

it("widens the hero's card on a tablet held sideways", () => {
  const at = (cardScale: number) => playmat.place(inputFor(1180, 820, { playerCount: 1, cardScale })).zones.me!.width;
  expect(at(1.5)).toBeGreaterThan(at(1) * 1.1);
});

it("keeps both mats clear of the hand on an upright tablet when the scenario has an area of its own", () => {
  for (const [width, height] of [
    [768, 1024],
    [820, 1180],
  ] as const) {
    const plain = playmat.place(inputFor(width, height, { playerCount: 1 }));
    const mission = playmat.place(inputFor(width, height, { playerCount: 1, scenarioArea: true }));
    expect(mission.zones).toEqual(plain.zones);
    expect(mission.contentHeight).toBeLessThanOrEqual(mission.tableWindow.height);
  }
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

describe.each(SCREENS)("the box an open mode asks in: %s", (_name, width, height) => {
  const formFactor = formFactorFor(width, height);
  const cases = Object.entries(LAYOUT_CASES).filter(
    ([, options]) => isPlayed(formFactor, options) && !options.replay && !options.replayBar,
  );

  it.each(cases)("is on screen, over no card in play and clear of the hand: %s", (_case, options) => {
    const input = inputFor(width, height, options);
    const { area } = input;
    const at = playmat.place(input);
    const box = at.prompt!;
    const { hand, actionBar, threat, villain, enemies, encounter, me, playArea, myPiles, team } = at.zones;
    expect(box.x).toBeGreaterThanOrEqual(area.x);
    expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width);
    expect(box.y + box.height).toBe(area.y + area.height);
    expect(rectsOverlap(box, hand)).toBe(false);
    // The table's window ends over the box, so no card of either mat is ever under it, scrolled or not.
    expect(at.tableWindow.y + at.tableWindow.height).toBeLessThanOrEqual(box.y);
    if (at.contentHeight <= at.tableWindow.height)
      for (const zone of [threat, villain, enemies, encounter, me, playArea, myPiles, team])
        if (zone) expect(rectsOverlap(box, zone)).toBe(false);
    if (formFactor === "tabletPortrait") {
      // The whole row under the hand, wide enough to set its words beside its buttons.
      expect([box.x, box.width]).toEqual([area.x, area.width]);
      expect(box.reach).toBeUndefined();
    } else {
      expect(box).toMatchObject(actionBar);
      // Choices that do not fit the corner spread over the hand, and over the powers where that is too narrow.
      const narrow = box.x + box.width - hand.x < 720;
      expect(box.reach).toBe(narrow ? area.x : hand.x);
    }
  });
});

it.each(SCREENS)("asks nothing under a watched replay: %s", (_name, width, height) => {
  const at = playmat.place(inputFor(width, height, { playerCount: 2, replay: true }));
  expect(at.prompt).toBeUndefined();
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

  const OPENED = [
    ...SCREENS,
    ["phone", 412, 924],
    ["small phone", 375, 667],
    ["phone sideways", 667, 375],
    ["short window", 960, 540],
    ["narrow short window", 720, 540],
    ["low window", 1180, 560],
  ] as const;
  it.each(OPENED)("hold their own side's opened group and never cover each other: %s", async (_name, width, height) => {
    await chooseTableLayout("playmat");
    const inside = (row: Rect, mat: Rect): boolean =>
      row.x >= mat.x - 1 &&
      row.y >= mat.y - 1 &&
      row.x + row.width <= mat.x + mat.width + 1 &&
      row.y + row.height <= mat.y + mat.height + 1;
    for (const playerCount of [1, 4])
      for (const group of ["ally", "upgrade", "support", "enemies", "attached"] as const) {
        const layout = boardLayout(screen(width, height), { playerCount, openGroup: { group, sideways: false } });
        // Large tables fan a group out in its own place; the rest give it a row.
        expect(layout.opened === undefined, `${group}, ${playerCount} heroes`).toBe(
          width >= 1024 && !isShortTable(screen(width, height)),
        );
        if (!layout.opened) continue;
        const { villain, hero, lent } = matRects(layout);
        expect(rectsOverlap(villain!, hero!), group).toBe(false);
        const own = group === "ally" || group === "upgrade" || group === "support";
        // The villain's cards on your side of the table bring a piece of his mat with them.
        expect(inside(layout.opened.rect, own ? hero! : (lent ?? villain!)), `${group} on its mat`).toBe(true);
      }
  });

  it("are gone while the open log covers an upright tablet", async () => {
    await chooseTableLayout("playmat");
    const layout = boardLayout(screen(820, 1180), { playerCount: 1, activeTab: "log" });
    expect(matRects(layout)).toEqual({ villain: null, hero: null, lent: null });
  });
});

it("lays a desktop's cards in play the same way at every card size", async () => {
  await chooseTableLayout("playmat");
  const viewport = { x: 0, y: 0, width: 1440, height: 900 };
  const modeAt = (cardScale: number) => {
    const layout = boardLayout(viewport, { playerCount: 1, cardScale });
    const standard = standardZonesOf(viewport, { playerCount: 1, cardScale }, layout);
    const card = { stack: null, attachments: 0 };
    return loosePlayAreaLayout({
      area: layout.zones.playArea!,
      standard: standard.playArea!,
      groups: [
        { kind: "ally", cards: [card, card] },
        { kind: "upgrade", cards: [card, card, card, card] },
      ],
      cardScale: tableScaleOf(layout, cardScale),
      fold: true,
    }).mode;
  };
  expect(modeAt(1)).not.toBe("crowded");
  expect(modeAt(1.5)).toBe(modeAt(1));
  await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
});
