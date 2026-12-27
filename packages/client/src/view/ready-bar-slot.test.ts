import { describe, expect, it } from "vitest";
import { boardLayout } from "../table-layouts/board-layout.js";
import { formFactorFor, TURN_ROW_HEIGHT, type Rect } from "./layout.js";
import {
  onReadyBarShowing,
  READY_BAR_LEFT,
  readyBarRect,
  readyBarSlot,
  readyBarShowing,
  setReadyBarShowing,
  setReadyBarSlot,
  turnBandFree,
  turnRowChatRect,
} from "./ready-bar-slot.js";

const ticker: Rect = { x: 517, y: 5, width: 528, height: 34 };
const phoneTicker: Rect = { x: 6, y: 36, width: 363, height: 24 };

const apart = (a: Rect, b: Rect): boolean =>
  a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x;

describe("where the ready check bar stands during a game", () => {
  it("is the whose-turn row's band, clear of the Chat button, at any size", () => {
    const row: Rect = { x: 0, y: 36, width: 375, height: 44 };
    const chat = turnRowChatRect(row, 10, "CHAT");
    const band = turnBandFree(row, chat);
    expect(band.x + band.width).toBeLessThanOrEqual(chat.x);
    expect(readyBarRect("phone", band, phoneTicker)).toEqual(band);
    expect(readyBarRect("desktop", band, ticker)).toEqual(band);
    // With no Chat the band runs to the row's end.
    const alone = turnBandFree(row, null);
    expect(alone.x + alone.width).toBeLessThanOrEqual(row.x + row.width);
    expect(alone.width).toBeGreaterThan(band.width);
  });

  it("falls back to the log's line when the game has no whose-turn row: a phone's own row, a wider title bar's middle", () => {
    expect(readyBarRect("phone", null, phoneTicker)).toEqual(phoneTicker);
    const bar = readyBarRect("desktop", null, ticker)!;
    expect(bar.x).toBe(READY_BAR_LEFT);
    expect(bar.x + bar.width).toBe(ticker.x + ticker.width);
    expect(bar.y + bar.height).toBeLessThanOrEqual(44);
    expect(readyBarRect("phoneLandscape", null, { x: 252, y: 5, width: 243, height: 22 })).not.toBeNull();
  });

  it("is nowhere when there is no room for a line", () => {
    expect(readyBarRect("desktop", null, null)).toBeNull();
    expect(readyBarRect("desktop", null, { x: 100, y: 5, width: 100, height: 34 })).toBeNull();
    expect(readyBarRect("phone", null, null)).toBeNull();
    expect(readyBarRect("phone", { x: 0, y: 36, width: 120, height: 38 }, null)).toBeNull();
  });

  it("lies over no zone, no zone tab and no Chat button of the layout at any size: it is the turn row's free band", () => {
    const sizes = [
      [375, 667],
      [412, 924],
      [860, 360],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ] as const;
    for (const [width, height] of sizes) {
      const at = `${width}x${height}`;
      const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 2, chromeExtra: TURN_ROW_HEIGHT });
      const form = formFactorFor(width, height);
      const chrome = layout.zones.chrome!;
      // The turn row is the last TURN_ROW_HEIGHT of the chrome, as `drawChrome` lays it out.
      const row: Rect = { x: chrome.x, y: chrome.y + chrome.height - TURN_ROW_HEIGHT, width, height: TURN_ROW_HEIGHT };
      const chat = turnRowChatRect(row, width >= 640 ? 80 : 10, "CHAT \u00b7 12");
      const bar = readyBarRect(form, turnBandFree(row, chat), phoneTicker);
      expect(bar, at).not.toBeNull();
      expect(bar!.y, at).toBeGreaterThanOrEqual(row.y);
      expect(bar!.y + bar!.height, at).toBeLessThanOrEqual(row.y + row.height);
      expect(bar!.x, at).toBeGreaterThanOrEqual(0);
      expect(bar!.x + bar!.width, at).toBeLessThanOrEqual(width);
      expect(apart(bar!, chat), `${at}: bar over Chat`).toBe(true);
      if (layout.zones.tabs) expect(apart(bar!, layout.zones.tabs), `${at}: bar over the tabs`).toBe(true);
      for (const key of ["threat", "enemies", "me", "playArea", "team", "encounter", "hand", "actionBar"] as const) {
        const zone = layout.zones[key];
        if (zone) expect(apart(bar!, zone), `${at}: bar over ${key}`).toBe(true);
      }
    }
  });
});

describe("the slot registry", () => {
  it("keeps a scene\x27s slot until it is cleared", () => {
    setReadyBarSlot("Board", ticker);
    expect(readyBarSlot("Board")).toEqual(ticker);
    setReadyBarSlot("Board", null);
    expect(readyBarSlot("Board")).toBeNull();
  });
});

it("tells a watcher when the ready check's prompt comes and goes, once each", () => {
  const seen: boolean[] = [];
  const off = onReadyBarShowing(() => seen.push(readyBarShowing()));
  setReadyBarShowing(true);
  setReadyBarShowing(true);
  setReadyBarShowing(false);
  off();
  setReadyBarShowing(true);
  setReadyBarShowing(false);
  expect(seen).toEqual([true, false]);
});
