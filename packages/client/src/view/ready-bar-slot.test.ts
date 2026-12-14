import { describe, expect, it } from "vitest";
import { boardLayout, formFactorFor, type Rect } from "./layout.js";
import { READY_BAR_LEFT, readyBarRect, readyBarSlot, setReadyBarSlot } from "./ready-bar-slot.js";

const tabs: Rect = { x: 0, y: 64, width: 375, height: 44 };
const ticker: Rect = { x: 517, y: 5, width: 528, height: 34 };

describe("where the ready check bar stands during a game", () => {
  it("is the tab row on a phone and a tablet held upright, whole width", () => {
    expect(readyBarRect("phone", tabs, { x: 6, y: 36, width: 363, height: 24 })).toEqual(tabs);
    expect(readyBarRect("tabletPortrait", { ...tabs, width: 768 }, ticker)).toEqual({ ...tabs, width: 768 });
  });

  it("is the title bar\x27s middle on a long table and a phone held sideways, from the round chip to the buttons", () => {
    const bar = readyBarRect("desktop", null, ticker)!;
    expect(bar.x).toBe(READY_BAR_LEFT);
    expect(bar.x + bar.width).toBe(ticker.x + ticker.width);
    // It stays inside the bar\x27s own height and never reaches the buttons on the right.
    expect(bar.y).toBeGreaterThanOrEqual(0);
    expect(bar.y + bar.height).toBeLessThanOrEqual(44);
    expect(readyBarRect("phoneLandscape", null, { x: 252, y: 5, width: 243, height: 22 })).not.toBeNull();
  });

  it("is nowhere when there is no room for a line", () => {
    expect(readyBarRect("desktop", null, null)).toBeNull();
    expect(readyBarRect("desktop", null, { x: 100, y: 5, width: 100, height: 34 })).toBeNull();
    expect(readyBarRect("phone", null, ticker)).toBeNull();
  });

  it("lies over no zone of the layout at any size: it is the title bar or the tab row, never a card", () => {
    const sizes = [
      [375, 667],
      [412, 924],
      [860, 360],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ] as const;
    for (const [width, height] of sizes) {
      const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 2 });
      const form = formFactorFor(width, height);
      const chrome = layout.zones.chrome!;
      // Stand in for the ticker the chrome draws: inside the bar, right of the chip, left of the buttons.
      const ticker = { x: 250, y: chrome.y + 5, width: width - 350, height: chrome.height - 10 };
      const bar = readyBarRect(form, layout.zones.tabs, ticker);
      if (!bar) continue;
      const own = bar.y === layout.zones.tabs?.y ? layout.zones.tabs : chrome;
      expect(bar.y, `${width}x${height}`).toBeGreaterThanOrEqual(own.y - 1);
      expect(bar.y + bar.height, `${width}x${height}`).toBeLessThanOrEqual(own.y + own.height + 1);
      for (const key of ["threat", "enemies", "me", "playArea", "team", "encounter", "hand", "actionBar"] as const) {
        const zone = layout.zones[key];
        if (!zone) continue;
        const apart =
          bar.y + bar.height <= zone.y ||
          zone.y + zone.height <= bar.y ||
          bar.x + bar.width <= zone.x ||
          zone.x + zone.width <= bar.x;
        expect(apart, `${width}x${height}: bar over ${key}`).toBe(true);
      }
    }
  });
});

describe("the slot registry", () => {
  it("keeps a scene\x27s slot until it is cleared", () => {
    setReadyBarSlot("Board", tabs);
    expect(readyBarSlot("Board")).toEqual(tabs);
    setReadyBarSlot("Board", null);
    expect(readyBarSlot("Board")).toBeNull();
  });
});
