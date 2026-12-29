import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openDockGrow,
  villainBandOptions,
  villainDockRects,
  villainDockWidthFor,
  villainPanelOn,
  villainPresentationFor,
  villainWideDockWidthFor,
} from "../../view/villain-dock.js";
import {
  formFactorFor,
  rectsOverlap,
  scrollLayout,
  SCROLLING_ZONES,
  type LayoutOptions,
  type Rect,
} from "../../view/layout.js";
import { looseEnemiesLayout, villainAtEnd } from "../../view/loose-enemies.js";
import { holdTableDensity } from "../../view/table-density.js";
import { minionsLie } from "../../view/minions-lie.js";
import { VILLAIN_SHORT_TABLE_DOCK } from "../../view/loose-villain-panel-layout.js";
import { LOOSE_PLAY_FLOOR } from "../../view/loose-play-area.js";
import { splitMissionArea } from "../../view/mission-area-layout.js";
import { logDockWidthFor } from "../../view/log-dock.js";
import { playSheetColumns, playSheetPad } from "../../view/play-sheet.js";
import { pickCorner } from "../../view/asked-box-layout.js";
import { commitBarLayout } from "../../view/basic-powers-layout.js";
import { chatOpeningPlace } from "../../view/room-chat-window.js";
import { warningsRoom } from "../../view/warnings-room.js";
import { transportLayout } from "../../view/replay-transport-model.js";
import { resolveAnchor } from "../../view/guide-anchor.js";
import { faceTargetY, isLowSide, lowCeiling } from "../../view/side-panel-layout.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";
import { anchorTable, isPlayed, LAYOUT_CASES } from "../layout-cases.js";

const screen = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
const SCREENS = {
  desktop: screen(1440, 900),
  "small laptop": screen(1280, 720),
  "wide desktop": screen(2560, 1440),
  "sideways tablet": screen(1180, 820),
  "small sideways tablet": screen(1024, 768),
  "upright tablet": screen(820, 1180),
  "small upright tablet": screen(768, 1024),
  ultrawide: screen(3440, 1440),
  "low ultrawide": screen(2560, 1080),
};

// The entrance's sound brings in the whole app, seconds of code the first hook would wait for.
vi.mock("../../audio/landing-sound.js", () => ({ landingSound: () => ({ at() {}, end() {} }) }));

// The first pick of a layout may read much of the app with it: over the 10 s default beside many other files.
beforeEach(async () => {
  expect(await chooseTableLayout("face-off")).toBe("face-off");
}, 120_000);
afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

/** At the standard size a play area this tall takes two rows, which larger cards give up. */
const TWO_ROWS_FROM = LOOSE_PLAY_FLOOR * 2;

/** These stand along the foot of an upright tablet; a landscape table's foot has a test of its own. */
const CASES: Readonly<Record<string, LayoutOptions>> = {
  ...LAYOUT_CASES,
  replay: { playerCount: 2, replay: true },
  "replay beside a rail": { playerCount: 1, replay: true, villainDock: 300 },
  "villain foot": { playerCount: 1, villainFoot: 354 },
  "tall villain foot": { playerCount: 4, villainFoot: 500, chromeExtra: 44 },
};

const LANDSCAPE_FOOT = 158;

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

/** Everything on the table is on the screen, has a size, and lies clear of the rest. */
function expectRoom(viewport: Rect, options: LayoutOptions): void {
  const layout = boardLayout(viewport, options);
  if (!isPlayed(layout.formFactor, options)) return;
  // A landscape table's foot takes no more than this.
  if ((options.villainFoot ?? 0) > LANDSCAPE_FOOT && layout.formFactor !== "tabletPortrait") return;
  const { zones, sides, basics, villainFoot } = layout;
  const { me: _hero, villain: _villain, ...rest } = zones;
  const parts: [string, Rect][] = [
    ...Object.entries(rest).flatMap(([name, rect]): [string, Rect][] =>
      // What scrolls goes under the hand and the bar, which are pinned.
      rect && rect.height > 0 && !(layout.maxScroll > 0 && ["hand", "actionBar"].includes(name)) ? [[name, rect]] : [],
    ),
    ["hero numbers", sides!.hero.info],
    ["villain numbers", sides!.villain.info],
    ...(basics ? [["basic powers", basics] as [string, Rect]] : []),
    ...(villainFoot && layout.maxScroll === 0 ? [["villain phase", villainFoot] as [string, Rect]] : []),
  ];
  for (const [name, rect] of parts) {
    expect(inside(rect, viewport), `${name} is on the screen`).toBe(true);
    expect(Math.min(rect.width, rect.height), `${name} has a size`).toBeGreaterThan(40);
  }
  for (const [i, [a, first]] of parts.entries())
    for (const [b, second] of parts.slice(i + 1))
      expect(rectsOverlap(first, second), `${a} is clear of ${b}`).toBe(false);
  expect(inside(sides!.hero.info, sides!.hero.rect)).toBe(true);
  expect(inside(sides!.villain.info, sides!.villain.rect)).toBe(true);
  expect(sides!.hero.rect).toEqual(zones.me);
}

describe("a pick on the table with the asking card pictured", () => {
  it.each([
    ["desktop", SCREENS.desktop],
    ["small laptop", SCREENS["small laptop"]],
    ["sideways tablet", SCREENS["sideways tablet"]],
    ["small sideways tablet", SCREENS["small sideways tablet"]],
  ])("keeps clear of the villain's numbers and End turn with several targets' words: %s", (_name, viewport) => {
    const layout = boardLayout(viewport, { playerCount: 1 });
    const anchor = { ...layout.askedCorner!, top: layout.zones.chrome.height, keepClear: layout.questionKeepClear! };
    const { corner, cap } = pickCorner(anchor, viewport);
    // Several targets' lines make it taller than the prompt box, up to its cap.
    const tall = { ...corner, y: corner.y + corner.height - cap, height: cap };
    expect(cap).toBeGreaterThan(corner.height);
    for (const box of [corner, tall]) {
      expect(inside(box, viewport)).toBe(true);
      expect(rectsOverlap(box, layout.sides!.villain.info)).toBe(false);
      expect(rectsOverlap(box, commitBarLayout(layout.zones.actionBar, "none").endTurn)).toBe(false);
    }
  });
});

describe.each([
  [768, 600],
  [800, 620],
  [940, 700],
])("with the villain phase along the foot of a small landscape table, %ix%i", (width, height) => {
  it.each([1, 4])("keeps both rows of cards readable and nothing under another, %i seats", (playerCount) => {
    const viewport = screen(width, height);
    const dock = villainBandOptions(viewport, 0);
    expect(dock.villainFoot).toBe(VILLAIN_SHORT_TABLE_DOCK);
    const { zones, tableWindow, villainFoot, maxScroll } = boardLayout(viewport, { playerCount, ...dock });
    expect(maxScroll).toBe(0);
    for (const row of [zones.enemies!, zones.playArea!]) expect(row.height).toBeGreaterThanOrEqual(108);
    const opened = villainBandOptions(viewport, openDockGrow(viewport));
    expect(opened.villainFoot).toBe(LANDSCAPE_FOOT);
    const under = boardLayout(viewport, { playerCount, ...opened }).zones;
    // Lower while the dock is open for its details.
    for (const row of [under.enemies!, under.playArea!]) expect(row.height).toBeGreaterThanOrEqual(90);
    for (const foot of [dock, opened])
      for (const chromeExtra of [0, 44]) expectRoom(viewport, { playerCount, chromeExtra, ...foot });
    expect(tableWindow.y + tableWindow.height).toBeLessThanOrEqual(zones.hand.y);
    expect(zones.hand.y + zones.hand.height).toBeLessThanOrEqual(villainFoot!.y);
    expect(zones.playArea!.y + zones.playArea!.height).toBeLessThanOrEqual(zones.hand.y);
  });
});

describe.each(Object.entries(SCREENS))("on a %s", (_screen, viewport) => {
  it.each(Object.entries(CASES))("gives everything room of its own: %s", (_name, options: LayoutOptions) =>
    expectRoom(viewport, options),
  );

  it("shows every zone at once, with your hero left of the villain", () => {
    const layout = boardLayout(viewport, { playerCount: 2 });
    expect(layout.tabbed).toBe(false);
    for (const name of SCROLLING_ZONES) expect(layout.zones[name], name).not.toBeNull();
    expect(layout.sides!.hero.info.x).toBeLessThan(layout.sides!.villain.info.x);
  });

  it("gives a replay's controls the width they need, none over another, beside a rail or not", () => {
    for (const villainDock of [0, 300, 420]) {
      const { formFactor, zones } = boardLayout(viewport, { playerCount: 1, replay: true, villainDock });
      if (formFactor === "tabletPortrait" && villainDock) continue;
      const { controls, seek } = transportLayout(zones.actionBar!);
      const rects = [...controls.values(), seek];
      for (const [i, one] of rects.entries()) {
        expect(inside(one, zones.actionBar!)).toBe(true);
        for (const other of rects.slice(i + 1)) expect(rectsOverlap(one, other)).toBe(false);
      }
      expect(seek.width).toBeGreaterThan(60);
    }
  });

  it("shows a card in the sheet no smaller than on the table, with a log docked beside it", () => {
    const { formFactor, playSheet } = boardLayout(viewport, {
      playerCount: 1,
      ...(formFactorFor(viewport.width, viewport.height) === "tabletPortrait"
        ? {}
        : { villainDock: logDockWidthFor(viewport.width) }),
    });
    const width = playSheet!.width - 2 * playSheetPad(playSheet!.width);
    expect(width / playSheetColumns(formFactor, playSheet!.width)).toBeGreaterThan((LOOSE_PLAY_FLOOR * 5) / 7);
  });

  it("takes no height from any row for larger cards, and keeps every minion in its row", () => {
    const usual = boardLayout(viewport, { playerCount: 1 });
    for (const cardScale of [1.25, 1.5, 2]) {
      const large = boardLayout(viewport, { playerCount: 1, cardScale });
      for (const zone of ["threat", "enemies", "playArea"] as const)
        if (zone !== "playArea" || usual.zones.playArea!.height < TWO_ROWS_FROM)
          expect(large.zones[zone]!.height, zone).toBeGreaterThanOrEqual(usual.zones[zone]!.height);
      expect(large.maxScroll).toBe(usual.maxScroll);
      const zone = large.zones.enemies!;
      for (const minions of [1, 2, 4, 6]) {
        const { minionArea } = looseEnemiesLayout({
          rect: zone,
          villain: null,
          hasVillain: false,
          otherVillains: 0,
          environments: 0,
          minions,
          standard: { rect: usual.zones.enemies!, villain: null },
        });
        for (const { rect } of minionsLie(minionArea, minions, false).cards)
          expect(rect.y + rect.height).toBeLessThanOrEqual(zone.y + zone.height + 1);
      }
    }
  });
});

describe("the villain's cards", () => {
  const atEnd = (viewport: Rect, options: LayoutOptions) => villainAtEnd(boardLayout(viewport, options).zones, true);

  it.each([
    ["desktop", SCREENS.desktop],
    ["small laptop", SCREENS["small laptop"]],
    ["sideways tablet", SCREENS["sideways tablet"]],
    ["small sideways tablet", SCREENS["small sideways tablet"]],
    ["ultrawide", SCREENS.ultrawide],
    ["television in couch mode", screen(1097, 617)],
  ])("lie against his side with his piles outermost, over your row the other way round: %s", (_name, viewport) => {
    for (const options of [
      { playerCount: 1 },
      { playerCount: 4, cardScale: 1.5 },
      { playerCount: 1, villainDock: villainDockWidthFor(viewport.width) },
    ]) {
      const { zones, sides } = boardLayout(viewport, options);
      const { encounter, enemies, playArea, myPiles } = zones;
      expect(atEnd(viewport, options)).toBe(true);
      expect(encounter!.x).toBeGreaterThan(enemies!.x + enemies!.width);
      expect(encounter!.x + encounter!.width).toBeLessThanOrEqual(sides!.villain.rect.x);
      expect([encounter!.x, encounter!.width]).toEqual([myPiles!.x, myPiles!.width]);
      expect([enemies!.x, enemies!.width]).toEqual([playArea!.x, playArea!.width]);
    }
  });

  it("lie there in a low window and at the Tablet density", () => {
    const low = screen(960, 540);
    try {
      for (const [viewport, density] of [
        [low, "desktop"],
        [SCREENS.desktop, "tablet"],
        [SCREENS["small sideways tablet"], "tablet"],
        [SCREENS.ultrawide, "tablet"],
      ] as const) {
        holdTableDensity(density);
        for (const playerCount of [1, 4]) {
          const { zones, sides } = boardLayout(viewport, { playerCount });
          expect(atEnd(viewport, { playerCount })).toBe(true);
          expect(zones.encounter!.x + zones.encounter!.width).toBeLessThanOrEqual(sides!.villain.rect.x);
          expect(zones.enemies!.x).toBe(zones.playArea!.x);
        }
      }
    } finally {
      holdTableDensity("desktop");
    }
  });

  it("keep their place on an upright tablet and on a phone", () => {
    for (const viewport of [SCREENS["upright tablet"], screen(412, 924), screen(924, 412), screen(667, 375)])
      expect(atEnd(viewport, { playerCount: 1 })).toBe(false);
  });
});

/** What a 1080p television is laid out as at 175%, and what meets there in a player's own turn. Shorter ones lie as a phone does. */
describe.each([screen(1097, 617)])("in couch mode at $width x $height", (viewport) => {
  it.each(["solo", "four heroes", "large cards", "review handle", "neutral area"])(
    "gives everything room of its own: %s",
    (name) => expectRoom(viewport, CASES[name]!),
  );
});

describe("the villain phase", () => {
  it.each([
    [960, 600],
    [1024, 768],
    [1140, 800],
    [1097, 617],
    [1180, 820],
    [1130, 585],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ])(
    "keeps the table's shape as the villain phase opens beside it and widens to ask something, at %ix%i",
    (width, height) => {
      const [usual, wide] = [villainDockWidthFor(width), villainWideDockWidthFor(width)].map((villainDock) =>
        boardLayout(screen(width, height), { playerCount: 1, villainDock, scenarioArea: true }),
      );
      const before = boardLayout(screen(width, height), { playerCount: 1 });
      const upright = (layout: typeof usual) => layout!.sides!.hero.rect.height < height / 2;
      expect(upright(before)).toBe(false);
      expect(upright(usual)).toBe(false);
      expect(upright(wide)).toBe(false);
      expect(splitMissionArea(wide!.zones.enemies!, true).enemies.height).toBeGreaterThanOrEqual(40);
    },
  );

  const shapeOn = ({ width, height }: Rect) =>
    villainPresentationFor({
      size: { width, height },
      dockTable: true,
      recap: false,
      peeking: false,
    });

  it("docks beside the table on a wide screen and along the foot of an upright tablet, clear of every card", () => {
    for (const name of ["desktop", "sideways tablet"] as const) expect(shapeOn(SCREENS[name])).toBe("rail");
    const upright = SCREENS["upright tablet"];
    expect(shapeOn(upright)).toBe("band");
    const low = boardLayout(upright, { playerCount: 1, ...villainBandOptions(upright, 0) });
    const tall = boardLayout(upright, { playerCount: 1, ...villainBandOptions(upright, 1) });
    const panel = villainDockRects("band", low, 0).panel!;
    expect(panel.y + panel.height).toBe(upright.height);
    expect(panel.y).toBe(low.zones.actionBar.y + low.zones.actionBar.height);
    expect(villainPanelOn("band", upright, { playerCount: 1 }, 0, 0)).toEqual(tall.villainFoot);
    expect(tall.villainFoot!.height).toBeGreaterThan(panel.height);
  });

  it("docks along the foot of a phone, either way up, and of a short table", () => {
    expect(shapeOn(screen(375, 667))).toBe("band");
    expect(shapeOn(screen(860, 360))).toBe("band");
    for (const size of [screen(800, 560), screen(960, 540), screen(889, 500)]) expect(shapeOn(size)).toBe("band");
  });
});

it("scrolls both sides with the cards when a tall villain phase leaves too little room", () => {
  const layout = boardLayout(SCREENS["small upright tablet"], CASES["tall villain foot"]!);
  expect(layout.maxScroll).toBeGreaterThan(0);
  const down = scrollLayout(layout, 40);
  expect(down.sides!.hero.rect).toEqual(down.zones.me);
  expect(down.sides!.villain.info.y).toBe(layout.sides!.villain.info.y - 40);
  expect(down.zones.enemies!.y).toBe(layout.zones.enemies!.y - 40);
});

it.each(["desktop", "small laptop", "wide desktop", "sideways tablet", "small sideways tablet"] as const)(
  "gives the prompt a box over the foot of the action bar on a %s",
  (name) => {
    const { prompt, zones, sides, basics } = boardLayout(SCREENS[name], { playerCount: 1 });
    const bar = zones.actionBar;
    expect([prompt!.x, prompt!.width, prompt!.y + prompt!.height]).toEqual([bar.x, bar.width, bar.y + bar.height]);
    expect(prompt!.height).toBeGreaterThanOrEqual(bar.height);
    for (const clear of [zones.hand, sides!.villain.info, sides!.hero.info, basics!])
      expect(rectsOverlap(prompt!, clear)).toBe(false);
  },
);

it.each(Object.keys(SCREENS) as (keyof typeof SCREENS)[])(
  "keeps both faces and health bars in view beside the sheet of every card on a %s",
  (name) => {
    const { playSheet, zones, sides, prompt, viewport } = boardLayout(SCREENS[name], { playerCount: 1 });
    const { hero, villain } = sides!;
    // An upright tablet's sheet lies over the bar and the box at the foot, which span the screen.
    const cornered = prompt && prompt.width < viewport.width;
    for (const clear of [hero.info, villain.info, ...(cornered ? [prompt, zones.actionBar] : [])])
      expect(rectsOverlap(playSheet!, clear)).toBe(false);
    expect(inside(playSheet!, viewport)).toBe(true);
    expect(playSheet!.height).toBeGreaterThanOrEqual(420);
  },
);

it.each(["desktop", "sideways tablet"] as const)(
  "leaves two rows of your cards their height on a %s, and the villain's row most of its own",
  (name) => {
    const { playArea, enemies } = boardLayout(SCREENS[name], { playerCount: 1 }).zones;
    expect(playArea!.height).toBeGreaterThanOrEqual(LOOSE_PLAY_FLOOR * 2 + 10);
    expect(enemies!.height).toBeGreaterThanOrEqual(190);
  },
);

it.each<[string, Rect, LayoutOptions]>([
  ["a short laptop", screen(1366, 768), { playerCount: 1 }],
  ["a small sideways tablet", SCREENS["small sideways tablet"], { playerCount: 1 }],
  ["larger cards", SCREENS.desktop, { playerCount: 1, cardScale: 1.5 }],
  ["the villain phase beside a tablet", SCREENS["sideways tablet"], { playerCount: 1, villainDock: 440 }],
])("keeps the villain's row its even share where two rows would not fit: %s", (_name, viewport, options) => {
  const { playArea, enemies } = boardLayout(viewport, options).zones;
  expect(Math.abs(enemies!.height - playArea!.height)).toBeLessThanOrEqual(1);
});

it.each(["desktop", "sideways tablet", "small sideways tablet", "upright tablet"] as const)(
  "gives a neutral play area's row its height in the schemes' zone, not the villain's row, on a %s",
  (name) => {
    const usual = boardLayout(SCREENS[name], { playerCount: 1 }).zones;
    const { threat, playArea, enemies } = boardLayout(SCREENS[name], { playerCount: 1, neutralArea: true }).zones;
    expect(threat!.height).toBe(usual.threat!.height + 34);
    expect(enemies!.height).toBeLessThanOrEqual(usual.enemies!.height);
    expect(playArea!.height).toBeGreaterThanOrEqual(usual.playArea!.height - 34);
  },
);

it("keeps your cards in play as tall with teammates as without, over a tall villain phase", () => {
  for (const screenName of ["upright tablet", "small upright tablet"] as const)
    for (const playerCount of [2, 4]) {
      const height = (seats: number) =>
        boardLayout(SCREENS[screenName], { playerCount: seats, villainFoot: 531 }).zones.playArea!.height;
      expect(height(playerCount), `${screenName}, ${playerCount} heroes`).toBeGreaterThanOrEqual(height(1) - 4);
    }
});

it("keeps the hand and the sheet of every card off the villain's side on a very wide screen", () => {
  for (const viewport of [screen(2560, 1440), screen(3840, 2160)]) {
    const { zones, playSheet } = boardLayout(viewport, { playerCount: 1 });
    expect(rectsOverlap(zones.hand!, zones.villain!)).toBe(false);
    expect(rectsOverlap(playSheet!, zones.villain!)).toBe(false);
  }
});

it("gives a replay no prompt box, so all of the villain's side takes a press", () => {
  expect(boardLayout(SCREENS.desktop, { playerCount: 1 }).prompt).toBeDefined();
  expect(boardLayout(SCREENS.desktop, { playerCount: 1, replay: true }).prompt).toBeUndefined();
});

it("asks over the whole row of buttons on an upright tablet, except in a replay", () => {
  const { prompt, zones } = boardLayout(SCREENS["upright tablet"], { playerCount: 1 });
  expect(prompt).toEqual(zones.actionBar);
  expect(boardLayout(SCREENS["upright tablet"], { playerCount: 1, replay: true }).prompt).toBeUndefined();
});

it("points a lesson about the villain at his own side", () => {
  const frame = { cardRects: new Map(), focusRects: new Map(), instanceOfCode: () => null };
  const options: LayoutOptions = { playerCount: 1 };
  expect(resolveAnchor({ kind: "zone", id: "villain" }, anchorTable(SCREENS.desktop, options), frame)?.rect).toEqual(
    boardLayout(SCREENS.desktop, options).sides!.villain.rect,
  );
});

it.each([
  [1280, 720],
  [1440, 900],
  [2560, 1440],
])("opens room chat clear of both sides, the schemes and the villain phase at %ix%i", (width, height) => {
  const layout = boardLayout(screen(width, height), { playerCount: 1 });
  // The window's size: `mc-dialog.styles.ts`, a `movable` box.
  const chat = { ...chatOpeningPlace(layout)!, width: 360, height: 420 };
  for (const rect of [layout.sides!.hero.rect, layout.sides!.villain.rect, layout.zones.threat!])
    expect(rectsOverlap(chat, rect)).toBe(false);
  expect(chat.x + chat.width).toBeLessThan(width - villainDockWidthFor(width));
});

// Upright, the faces are the top of the table: there a warning keeps the usual place, over their pictures.
it.each(["desktop", "small laptop", "wide desktop", "sideways tablet", "small sideways tablet"] as const)(
  "shows a warning between the two sides on a %s",
  (name) => {
    const at = SCREENS[name];
    const layout = boardLayout(at, { playerCount: 2 });
    const { area } = warningsRoom(layout.warnings, layout.tableWindow, at);
    expect(area.x).toBeGreaterThanOrEqual(layout.sides!.hero.rect.x + layout.sides!.hero.rect.width);
    expect(area.x + area.width).toBeLessThanOrEqual(layout.sides!.villain.rect.x);
  },
);

it("keeps both faces clear of the words on an upright tablet", () => {
  for (const at of [SCREENS["upright tablet"], SCREENS["small upright tablet"]])
    for (const side of Object.values(boardLayout(at, { playerCount: 1 }).sides!)) {
      expect(isLowSide(side)).toBe(true);
      const words = lowCeiling(side.rect, side.rect.y) - side.rect.y;
      expect(faceTargetY(side)).toBeLessThan(words - 10);
      // And not cut off by the top of the side.
      expect(faceTargetY(side)).toBeGreaterThan(side.rect.height * 0.2);
    }
});
