import { afterEach, describe, expect, it } from "vitest";
import { resolveAnchor } from "../view/guide-anchor.js";
import { openLogRect } from "../view/log-dock.js";
import { hasOneRowBar } from "../view/loose-online.js";
import { CHROME_HEIGHT, PHONE_ONE_ROW, rectsOverlap, type Rect } from "../view/layout.js";
import { peekTopClear } from "../view/peek-banner.js";
import { villainDockRects } from "../view/villain-dock.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout, currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS } from "./index.js";
import { anchorTable, isPlayed, LAYOUT_CASES } from "./layout-cases.js";
import type { TableLayout, TableLayoutEntry } from "./table-layout.js";

const PHONE: Rect = { x: 0, y: 0, width: 375, height: 667 };
const DESKTOP: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const classic = currentTableLayout();

/** A layout that shows every zone at once at any size: Classic's long table, on a phone too. */
const untabbed: TableLayout = {
  place: (input) => classic.place({ ...input, formFactor: "desktop" }),
};
const entry = (id: string, load: TableLayoutEntry["load"]): TableLayoutEntry => ({
  id,
  load,
  name: { en: id, es: id },
  about: { en: "", es: "" },
  picture: [],
});

afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

it.each(TABLE_LAYOUTS)("$id says in Settings whether cards are dragged onto a target on it", async (listed) => {
  await chooseTableLayout(listed.id);
  expect(boardLayout(DESKTOP, { playerCount: 1 }).looseCards ?? false).toBe(listed.dragsToTarget ?? false);
});

describe("choosing a table layout", () => {
  it("puts the picked one in use", async () => {
    expect(await chooseTableLayout("open", [entry("open", async () => untabbed)])).toBe("open");
    expect(currentTableLayout()).toBe(untabbed);
  });

  it.each([["a layout since removed"], [undefined], [null], [7]])("comes to Classic for %s", async (saved) => {
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(await chooseTableLayout(saved)).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(currentTableLayout()).toBe(classic);
  });

  it("leaves a layout once when another is picked, and never when it is picked again", async () => {
    let left = 0;
    // A new object from every load, as a layout built by a factory is.
    const open = entry("open", async () => ({ ...untabbed, leave: () => left++ }));
    await chooseTableLayout("open", [open]);
    const inUse = currentTableLayout();
    await chooseTableLayout("open", [open]);
    expect(currentTableLayout()).toBe(inUse);
    expect(left).toBe(0);
    await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
    await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
    expect(left).toBe(1);
  });

  it("comes to Classic when the layout's code cannot be fetched, as on a device that is offline", async () => {
    const offline = entry("open", () => Promise.reject(new Error("Failed to fetch dynamically imported module")));
    expect(await chooseTableLayout("open", [offline])).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(currentTableLayout()).toBe(classic);
  });

  it("keeps the later of two picks, whichever loads first", async () => {
    let arrive = (_layout: TableLayout): void => {};
    const slow = entry("slow", () => new Promise((resolve) => (arrive = resolve)));
    const first = chooseTableLayout("slow", [slow]);
    await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
    arrive(untabbed);
    expect(await first).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(currentTableLayout()).toBe(classic);
  });
});

const SMALL: Rect[] = [PHONE, { ...PHONE, width: 820, height: 1180 }, { ...PHONE, width: 860, height: 360 }];

describe.each(TABLE_LAYOUTS.map((listed) => listed.id))("what the shared table counts on from %s", (id) => {
  it.each(Object.entries(LAYOUT_CASES))("keeps the table clear of what is around it: %s", async (_name, options) => {
    expect(await chooseTableLayout(id)).toBe(id);
    for (const screen of [...SMALL, DESKTOP]) {
      const layout = boardLayout(screen, options);
      const { formFactor, tableWindow, zones } = layout;
      if (!isPlayed(formFactor, options)) continue;
      for (const pinned of [zones.chrome, zones.tabs, zones.hand, zones.actionBar])
        if (pinned) expect(rectsOverlap(tableWindow, pinned)).toBe(false);
      // Loose cards on an upright phone have one row; a replay's controls keep both.
      const oneRow = hasOneRowBar(layout) && formFactor === "phone" && !options.replayBar && !options.replay;
      const barHeight = oneRow ? PHONE_ONE_ROW : CHROME_HEIGHT[formFactor];
      expect(zones.chrome.height).toBeGreaterThanOrEqual(barHeight + (options.chromeExtra ?? 0));
      // The villain phase or the log docked on the right starts where the table ends.
      expect(tableWindow.x + tableWindow.width).toBe(screen.width - (options.villainDock ?? 0));
    }
  });

  it.each(Object.entries(LAYOUT_CASES))("has a place for every zone a lesson points at: %s", async (_name, options) => {
    await chooseTableLayout(id);
    const frame = { cardRects: new Map(), focusRects: new Map(), instanceOfCode: () => null };
    for (const screen of [...SMALL, DESKTOP]) {
      const { formFactor } = boardLayout(screen, options);
      if (!isPlayed(formFactor, options)) continue;
      // Under its bar on so low a screen the table may scroll, and no lesson runs in a replay (`BoardScene#syncGuide`).
      if (options.replayBar && formFactor === "phoneLandscape") continue;
      for (const zone of [
        "mainScheme",
        "sideSchemes",
        "villain",
        "minions",
        "encounter",
        "identity",
        "playArea",
        "hand",
      ]) {
        const found = resolveAnchor({ kind: "zone", id: zone }, anchorTable(screen, options), frame);
        expect(found, `${zone} at ${screen.width}x${screen.height}`).not.toBeNull();
        expect(Math.min(found!.rect.width, found!.rect.height), zone).toBeGreaterThan(20);
      }
    }
  });
});

describe.each(TABLE_LAYOUTS.map((listed) => listed.id))("the open log on a phone, from %s", (id) => {
  it("leaves the basic powers the room they had", async () => {
    await chooseTableLayout(id);
    for (const [width, height] of [
      [375, 667],
      [860, 360],
    ] as const) {
      const screen: Rect = { ...PHONE, width, height };
      const shut = boardLayout(screen, { playerCount: 1 });
      const open = boardLayout(screen, { playerCount: 1, activeTab: "log" });
      expect(open.basics).toEqual(shut.basics);
      expect(open.zones.actionBar).toEqual(shut.zones.actionBar);
      if (open.basics) expect(rectsOverlap(open.basics, open.zones.log!)).toBe(false);
    }
  });

  it.each([
    [412, 924],
    [860, 360],
    [768, 1024],
  ])("has all of a table of loose cards under the title bar, or its own zone, at %ix%i", async (width, height) => {
    await chooseTableLayout(id);
    const open = boardLayout({ ...PHONE, width, height }, { playerCount: 1, activeTab: "log" });
    const top = open.zones.chrome.y + open.zones.chrome.height;
    const whole = { x: 0, y: top, width, height: height - top };
    expect(openLogRect(open, 0, false)).toEqual(open.looseCards ? whole : open.zones.log);
  });

  it("leaves a replay its controls", async () => {
    await chooseTableLayout(id);
    const open = boardLayout({ ...PHONE, width: 412, height: 924 }, { playerCount: 1, activeTab: "log", replay: true });
    const log = openLogRect(open, 0, true);
    expect(log.height).toBeGreaterThan(300);
    expect(rectsOverlap(log, open.zones.actionBar)).toBe(false);
  });
});

describe("the open log or mission card on a small screen", () => {
  it.each([
    ["with tabs", classic],
    ["without tabs", untabbed],
  ])("takes the table's place, with nothing left under it, %s", async (_name, table) => {
    await chooseTableLayout("open", [entry("open", async () => table)]);
    for (const screen of SMALL) {
      const { tableWindow, maxScroll, zones } = boardLayout(screen, { playerCount: 2, activeTab: "log" });
      const { chrome: _chrome, tabs: _tabs, hand: _hand, actionBar: _bar, log, ...covered } = zones;
      expect(log && rectsOverlap(log, tableWindow)).toBe(true);
      expect(maxScroll).toBe(0);
      expect(Object.values(covered).filter((zone) => zone !== null)).toEqual([]);
    }
  });
});

describe("a small screen without tabs", () => {
  it("is still a small screen, and Classic's tabs are its own", async () => {
    expect(boardLayout(PHONE, { playerCount: 1 })).toMatchObject({ smallScreen: true, tabbed: true, activeTab: "me" });
    expect(boardLayout(DESKTOP, { playerCount: 1 })).toMatchObject({ smallScreen: false, tabbed: false });
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(boardLayout(PHONE, { playerCount: 1 })).toMatchObject({ smallScreen: true, tabbed: false, activeTab: null });
  });

  it("leaves no room for a tab rail above a banner", async () => {
    const withRail = peekTopClear(PHONE);
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(peekTopClear(PHONE)).toBeLessThan(withRail);
  });

  it("leaves none either for a rail along the bottom", async () => {
    const low: TableLayout = {
      place: (input) => {
        const placed = classic.place(input);
        const { chrome, tabs, hand } = placed.zones;
        const y = chrome.y + chrome.height;
        return {
          ...placed,
          zones: { ...placed.zones, tabs: tabs && { ...tabs, y: hand.y - tabs.height } },
          tableWindow: { ...placed.tableWindow, y },
        };
      },
    };
    const withRail = peekTopClear(PHONE);
    await chooseTableLayout("low", [entry("low", async () => low)]);
    expect(boardLayout(PHONE, { playerCount: 1 }).tabbed).toBe(true);
    expect(peekTopClear(PHONE)).toBeLessThan(withRail);
    const peek = villainDockRects("peek", boardLayout(PHONE, { playerCount: 1 }), 0).peekArea!;
    expect(peek.height).toBeGreaterThan(200);
  });

  it("has a lesson point at the zone where it is, with no tab to switch to", async () => {
    const anchor = { kind: "zone", id: "villain" } as const;
    const frame = { cardRects: new Map(), focusRects: new Map(), instanceOfCode: () => null };
    const options = { playerCount: 1, activeTab: "me" } as const;
    expect(resolveAnchor(anchor, anchorTable(PHONE, options), frame)?.tab).toBe("enemies");
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(resolveAnchor(anchor, anchorTable(PHONE, options), frame)).toEqual({
      rect: boardLayout(PHONE, options).zones.enemies,
      tab: null,
    });
  });
});
