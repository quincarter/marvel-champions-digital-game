import { describe, expect, test } from "vitest";
import { boardLayout } from "../table-layouts/board-layout.js";
import { cardRow, REFERENCE_VIEWPORTS, scrollLayout, type Rect } from "./layout.js";
import { logDockWidthFor } from "./log-dock.js";
import { askingDockHeight, sentenceDockHeight } from "./loose-villain-panel-layout.js";
import {
  dockGrowFor,
  heldDockHeight,
  detailsDockHeight,
  tallDockHeight,
  confirmKeyPressesPhase,
  villainDockRects,
  villainDockWidthFor,
  villainPanelOn,
  villainPresentationFor,
  villainWideDockWidthFor,
} from "./villain-dock.js";

const rect = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("villainPresentationFor", () => {
  const base = { dockTable: true, recap: false, peeking: false } as const;
  const sizes = { ...REFERENCE_VIEWPORTS, phoneLandscape: { width: 844, height: 390 } };
  test.each([
    ["desktop", "rail"],
    ["tabletLandscape", "band"],
    ["tabletPortrait", "tab"],
    ["phone", "tab"],
    ["phoneLandscape", "full"],
  ] as const)("%s docks as %s", (formFactor, kind) => {
    expect(villainPresentationFor({ ...base, size: sizes[formFactor] })).toBe(kind);
  });

  test("the recap and the setting turned off are full screen everywhere", () => {
    expect(villainPresentationFor({ ...base, size: sizes.desktop, recap: true })).toBe("full");
    expect(villainPresentationFor({ ...base, size: sizes.phone, dockTable: false })).toBe("full");
  });

  test("peeking only applies where the phase is a tab", () => {
    expect(villainPresentationFor({ ...base, size: sizes.phone, peeking: true })).toBe("peek");
    expect(villainPresentationFor({ ...base, size: sizes.desktop, peeking: true })).toBe("rail");
  });
});

describe("villainDockRects", () => {
  test("rail: the panel sits right of every table zone, under the chrome", () => {
    const viewport = rect(1440, 900);
    const dock = villainDockWidthFor(viewport.width);
    const layout = boardLayout(viewport, { playerCount: 2, villainDock: dock });
    const { panel, footer } = villainDockRects("rail", layout, dock);
    expect(footer).toBeNull();
    expect(panel!.y).toBe(layout.zones.chrome!.y + layout.zones.chrome!.height);
    expect(panel!.x + panel!.width).toBe(1440);
    for (const zone of [layout.zones.hand!, layout.zones.me!, layout.zones.enemies!]) {
      expect(overlaps(zone, panel!)).toBe(false);
    }
  });

  test("band: the panel covers the villain band and leaves the hero, play area and hand clear", () => {
    const layout = boardLayout(rect(1024, 768), { playerCount: 1 });
    const { panel } = villainDockRects("band", layout, 0);
    expect(panel!.height).toBeGreaterThan(200);
    for (const zone of [layout.zones.hand!, layout.zones.me!, layout.zones.playArea!]) {
      expect(overlaps(zone, panel!)).toBe(false);
    }
  });

  test("tab: the panel stops at the hand and the footer is the action bar; peek keeps only the footer", () => {
    const layout = boardLayout(rect(390, 844), { playerCount: 1 });
    const tab = villainDockRects("tab", layout, 0);
    expect(tab.panel!.y + tab.panel!.height).toBe(layout.zones.hand!.y);
    expect(tab.footer).toEqual(layout.zones.actionBar);
    const peek = villainDockRects("peek", layout, 0);
    expect(peek.panel).toBeNull();
    expect(peek.footer).toEqual(layout.zones.actionBar);
  });

  test("peek: the banner's band runs from under the tab rail to just above the hand, the action bar clear", () => {
    for (const [w, h] of [
      [390, 844],
      [768, 1024],
    ] as const) {
      const layout = boardLayout(rect(w, h), { playerCount: 2 });
      const { peekArea } = villainDockRects("peek", layout, 0);
      const tabs = layout.zones.tabs!;
      expect(peekArea!.y).toBeGreaterThanOrEqual(tabs.y + tabs.height);
      expect(overlaps(peekArea!, layout.zones.hand!)).toBe(false);
      expect(overlaps(peekArea!, layout.zones.actionBar!)).toBe(false);
      expect(villainDockRects("tab", layout, 0).peekArea).toBeNull();
    }
  });
});

const ZONE_NAMES = ["threat", "enemies", "encounter", "log", "me", "playArea", "team", "hand", "actionBar"] as const;

/** Every zone of `layout` (but the chrome) lies in the viewport, and no two overlap. */
function expectCleanLayout(layout: ReturnType<typeof boardLayout>, within: Rect = layout.viewport): void {
  const zones = ZONE_NAMES.flatMap((name) => (layout.zones[name] ? [[name, layout.zones[name]!] as const] : []));
  for (const [name, zone] of zones) {
    expect(zone.width, name).toBeGreaterThan(0);
    expect(zone.height, name).toBeGreaterThan(0);
    expect(zone.x, name).toBeGreaterThanOrEqual(within.x);
    expect(zone.y, name).toBeGreaterThanOrEqual(within.y);
    expect(zone.x + zone.width, name).toBeLessThanOrEqual(within.x + within.width + 0.5);
    expect(zone.y + zone.height, name).toBeLessThanOrEqual(within.y + within.height + 0.5);
  }
  for (const [i, [a, ra]] of zones.entries()) {
    for (const [b, rb] of zones.slice(i + 1)) expect(overlaps(ra, rb), `${a} / ${b}`).toBe(false);
  }
}

/** The card slots a one-row `cardRow` makes for 1, 5 and 12 cards lie inside `zone`. */
function expectRowsInside(zone: Rect, label: string): void {
  for (const count of [1, 5, 12]) {
    const slots = cardRow(zone, count);
    expect(slots, `${label} x${count}`).toHaveLength(count);
    for (const slot of slots) {
      expect(slot.x, `${label} x${count}`).toBeGreaterThanOrEqual(zone.x - 0.5);
      expect(slot.x + slot.width, `${label} x${count}`).toBeLessThanOrEqual(zone.x + zone.width + 0.5);
      expect(slot.y, `${label} x${count}`).toBeGreaterThanOrEqual(zone.y - 0.5);
      expect(slot.y + slot.height, `${label} x${count}`).toBeLessThanOrEqual(zone.y + zone.height + 0.5);
    }
  }
}

describe("villainWideDockWidthFor", () => {
  test.each([
    [1280, 676],
    [1366, 721],
    [1440, 760],
    [1920, 1014],
    [2560, 1100],
    [3440, 1100],
  ])("%i px wide: the rail is %i, never over half the table's share", (width, expected) => {
    const dock = villainWideDockWidthFor(width);
    expect(Math.abs(dock - expected)).toBeLessThanOrEqual(1);
    expect(dock).toBeGreaterThan(villainDockWidthFor(width) - 1);
    expect(width - dock).toBeGreaterThanOrEqual(600);
  });
});

describe("the wide rail (B1/B2)", () => {
  test.each([
    [1280, 800],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ])("%ix%i: the table lays out clean in the left part", (width, height) => {
    for (const playerCount of [1, 3]) {
      const dock = villainWideDockWidthFor(width);
      const layout = boardLayout(rect(width, height), { playerCount, villainDock: dock });
      const table = { x: 0, y: 0, width: width - dock, height };
      expectCleanLayout(layout, table);
      const { panel } = villainDockRects("rail", layout, dock);
      expect(panel!.x).toBe(width - dock);
      for (const name of ZONE_NAMES)
        if (layout.zones[name]) expect(overlaps(layout.zones[name]!, panel!), name).toBe(false);
      expectRowsInside(layout.zones.hand!, "hand");
      expectRowsInside(layout.zones.playArea!, "play area");
    }
  });
});

describe("the tall band (TB1/TB2)", () => {
  test.each([
    [1024, 768],
    [1180, 820],
  ])("%ix%i: a compact player row under a taller panel", (width, height) => {
    for (const playerCount of [1, 2]) {
      const normal = boardLayout(rect(width, height), { playerCount });
      const tall = boardLayout(rect(width, height), { playerCount, villainBand: { tall: true } });
      expect(normal.compactPlayerRow).toBeUndefined();
      expect(tall.compactPlayerRow).toBe(true);
      expectCleanLayout(tall);
      const panel = villainDockRects("band", tall, 0).panel!;
      const normalPanel = villainDockRects("band", normal, 0).panel!;
      expect(panel.height).toBeGreaterThan(normalPanel.height);
      expect(panel.height).toBeGreaterThanOrEqual(430);
      for (const name of ["me", "playArea", "team", "hand", "actionBar"] as const) {
        const zone = tall.zones[name];
        if (zone) expect(overlaps(zone, panel), name).toBe(false);
      }
      // The compact row is short; the panel keeps most of what the player band gave up.
      expect(tall.zones.me!.height).toBeLessThanOrEqual(96);
      expect(tall.zones.me!.y).toBe(tall.zones.playArea!.y);
      expectRowsInside(tall.zones.hand!, "hand");
      expectRowsInside(
        { ...tall.zones.playArea!, x: tall.zones.playArea!.x + 84, width: tall.zones.playArea!.width - 92 },
        "strip",
      );
    }
  });

  test("only a tablet landscape board takes the compact row", () => {
    expect(
      boardLayout(rect(1440, 900), { playerCount: 1, villainBand: { tall: true } }).compactPlayerRow,
    ).toBeUndefined();
  });

  test("at factor 1.5 the tall band still scrolls and the row stays one row", () => {
    const tall = boardLayout(rect(1024, 768), { playerCount: 1, villainBand: { tall: true }, cardScale: 1.5 });
    expect(scrollLayout(tall, tall.maxScroll).scrollY).toBe(tall.maxScroll);
    expect(tall.zones.me!.y).toBe(tall.zones.playArea!.y);
    expect(tall.maxScroll).toBeGreaterThan(0);
    expect(overlaps(tall.zones.hand!, villainDockRects("band", tall, 0).panel!)).toBe(false);
  });
});

describe("the tab panel (TB3)", () => {
  test("a tablet portrait still has a panel above the hand and a footer on the action bar", () => {
    const layout = boardLayout(rect(768, 1024), { playerCount: 1 });
    const { panel, footer } = villainDockRects("tab", layout, 0);
    expect(panel!.height).toBeGreaterThan(300);
    expect(panel!.y + panel!.height).toBe(layout.zones.hand!.y);
    expect(footer).toEqual(layout.zones.actionBar);
  });
});

describe("the dock along the foot", () => {
  test("gets the foot of the screen, and no zone of the table reaches into it", () => {
    const layout = boardLayout(rect(820, 1180), { playerCount: 1, villainFoot: 300 });
    expect(villainDockRects("band", layout, 0).panel).toEqual({ x: 0, y: 880, width: 820, height: 300 });
    expectCleanLayout(layout, { x: 0, y: 0, width: 820, height: 880 });
  });
});

describe("the game log opened inside the phase", () => {
  test.each([
    ["an upright phone", rect(412, 924)],
    ["a phone on its side", rect(860, 360)],
  ])("over a dock along the foot of %s, it runs from the title bar to the foot of the screen", (_name, viewport) => {
    const layout = boardLayout(viewport, { playerCount: 1, villainFoot: 88 });
    const { chrome } = layout.zones;
    const top = chrome.y + chrome.height;
    const { log } = villainDockRects("band", layout, 0);
    expect(log).toEqual({ x: 0, y: top, width: viewport.width, height: viewport.height - top });
  });

  test("over a short landscape table's dock, it is the column at the side it is on the player's turn", () => {
    const layout = boardLayout(rect(1024, 560), { playerCount: 1, villainFoot: 140 });
    const top = layout.zones.chrome.y + layout.zones.chrome.height;
    const width = logDockWidthFor(1024, layout.looseCards);
    expect(villainDockRects("band", layout, 0).log).toEqual({ x: 1024 - width, y: top, width, height: 560 - top });
  });

  test("in a replay it stays in the dock, clear of the replay's controls", () => {
    const layout = boardLayout(rect(412, 924), { playerCount: 1, villainFoot: 206 });
    const { panel, log } = villainDockRects("band", layout, 0, true);
    expect(log).toEqual(panel);
  });

  test("keeps to the panel beside the table, over the villain band and over the tabs", () => {
    const beside = boardLayout(rect(1440, 900), { playerCount: 1, villainDock: 475 });
    const over = boardLayout(rect(1024, 768), { playerCount: 1 });
    const tabs = boardLayout(rect(412, 924), { playerCount: 1 });
    for (const { panel, log } of [
      villainDockRects("rail", beside, 475),
      villainDockRects("band", over, 0),
      villainDockRects("tab", tabs, 0),
    ])
      expect(log).toEqual(panel);
  });
});

describe("the tall band's animated growth", () => {
  test("the panel grows monotonically with `grow`, and the row turns compact at the half", () => {
    const heights = [0, 0.25, 0.5, 0.75, 1].map((grow) => {
      const layout = boardLayout(rect(1024, 768), { playerCount: 1, villainBand: { tall: grow > 0, grow } });
      expectCleanLayout(layout);
      expect(layout.compactPlayerRow === true).toBe(grow >= 0.5);
      return villainDockRects("band", layout, 0).panel!.height;
    });
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights[4]).toBeGreaterThan(heights[0]!);
  });
});

describe("villainPanelOn", () => {
  test("measures the band on the table as scrolled, which is where the Board draws it", () => {
    const viewport = rect(960, 540);
    const options = { playerCount: 1, cardScale: 1.25 };
    const atRest = villainPanelOn("band", viewport, options, 0, 0)!;
    const scrolled = villainPanelOn("band", viewport, options, 9999, 0)!;
    const drawn = scrollLayout(boardLayout(viewport, { ...options, villainBand: { tall: true } }), 9999);
    expect(scrolled).toEqual(villainDockRects("band", drawn, 0).panel);
    expect(scrolled.height).toBeLessThan(atRest.height);
  });

  test("ignores the dock the table was last laid out for", () => {
    const viewport = rect(1280, 720);
    const rail = villainPanelOn("rail", viewport, { playerCount: 1 }, 0, 440);
    expect(rail!.width).toBe(440);
    expect(villainPanelOn("rail", viewport, { playerCount: 1, villainDock: 760 }, 0, 440)).toEqual(rail);
  });
});

describe("the dock at the foot of an upright phone", () => {
  test.each([
    [375, 667],
    [412, 924],
  ])("at %ix%i its tallest leaves the title bar, both sides, the schemes and enemies in sight", (width, height) => {
    const viewport = rect(width, height);
    expect(height - tallDockHeight(viewport)).toBeGreaterThanOrEqual(360);
    // Three options each have their row before it is at its tallest.
    expect(sentenceDockHeight(3)).toBeLessThanOrEqual(tallDockHeight(viewport));
    expect(dockGrowFor(viewport, sentenceDockHeight(2))).toBeLessThan(dockGrowFor(viewport, sentenceDockHeight(3)));
  });
});

describe("confirmKeyPressesPhase", () => {
  it("is only for the phase docked beside loose cards", () => {
    expect(confirmKeyPressesPhase(true, "rail")).toBe(true);
    expect(confirmKeyPressesPhase(true, "band")).toBe(true);
    // A phone's loose table keeps the phase as a tab, and the full screen is no dock.
    for (const shape of ["tab", "full", "peek", "hidden"]) expect(confirmKeyPressesPhase(true, shape)).toBe(false);
    expect(confirmKeyPressesPhase(false, "rail")).toBe(false);
  });
});

describe("the dock held through a step of the villain phase on loose cards", () => {
  const phone = { x: 0, y: 0, width: 375, height: 667 };
  const sideways = { x: 0, y: 0, width: 667, height: 375 };
  const tablet = { x: 0, y: 0, width: 768, height: 1024 };

  test("is laid out for two answers on an upright phone, and only grows within a step", () => {
    const start = heldDockHeight(phone, null, 0, 0);
    expect(start.dock).toBe(askingDockHeight(2));
    const taller = heldDockHeight(phone, start, 0, askingDockHeight(3));
    expect(taller.dock).toBe(askingDockHeight(3));
    expect(heldDockHeight(phone, taller, 0, 0).dock).toBe(taller.dock);
  });

  test("comes back to the usual size at the next step", () => {
    const taller = heldDockHeight(phone, null, 0, 300);
    expect(heldDockHeight(phone, taller, 1, 0).dock).toBe(askingDockHeight(2));
  });

  test("carries nothing to another screen size: a phone turned sideways has its low dock", () => {
    const upright = heldDockHeight(phone, null, 0, 300);
    const turned = heldDockHeight(sideways, upright, 0, 0);
    expect(turned.dock).toBe(0);
    expect(heldDockHeight(phone, turned, 0, 0).dock).toBe(askingDockHeight(2));
  });

  test("reserves nothing where the short dock answers as it stands", () => {
    expect(heldDockHeight(tablet, null, 0, 0).dock).toBe(0);
  });

  test("opens further than it rests for All details", () => {
    for (const viewport of [phone, { x: 0, y: 0, width: 412, height: 924 }, sideways, tablet]) {
      const resting = heldDockHeight(viewport, null, 0, 0).dock;
      expect(dockGrowFor(viewport, detailsDockHeight(viewport))).toBeGreaterThan(dockGrowFor(viewport, resting));
    }
  });
});
