import { describe, expect, test } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  beatsPanelHeight,
  firstTopOf,
  tableRowsShown,
  tallActionsLayout,
  wideActionsLayout,
  type GameOverActionsLayout,
} from "./game-over-actions-layout.js";

/** Three rematch buttons (a Civil War game the builder's Random made) and Back to title. */
const THREE = 3;

function expectClean(layout: GameOverActionsLayout, size: { width: number; height: number }): void {
  const rects: Rect[] = [...layout.actions, layout.back];
  for (const rect of rects) {
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(size.width);
    expect(rect.y + rect.height).toBeLessThanOrEqual(size.height);
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
  }
}

describe("wideActionsLayout with three rematch buttons", () => {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    test(`stays on screen and below the table panel at ${size.width}x${size.height}`, () => {
      const pad = Math.round(Math.min(48, size.width * 0.034));
      const sideWidth = Math.round(Math.min(330, size.width * 0.24));
      const tableBottom = 290;
      const layout = wideActionsLayout({
        sideX: size.width - pad - sideWidth,
        sideWidth,
        tableBottom,
        bodyBottom: size.height - pad,
        actions: THREE,
      });
      expectClean(layout, size);
      expect(layout.actions).toHaveLength(THREE);
      expect(layout.actions[0]!.y).toBeGreaterThanOrEqual(tableBottom);
      expect(layout.overflow).toBe(0);
    });
  }

  test("shortens the buttons to the touch floor when a four-hero table leaves little room, never off screen", () => {
    const roomy = wideActionsLayout({ sideX: 1000, sideWidth: 300, tableBottom: 200, bodyBottom: 880, actions: THREE });
    const tight = wideActionsLayout({ sideX: 1000, sideWidth: 300, tableBottom: 520, bodyBottom: 760, actions: THREE });
    expect(tight.actions[0]!.height).toBeLessThan(roomy.actions[0]!.height);
    expect(tight.actions[0]!.height).toBeGreaterThanOrEqual(44);
    expect(tight.back.y + tight.back.height).toBeLessThanOrEqual(760);
  });
});

describe("wideActionsLayout with Back to villains (#1521)", () => {
  const sideways = { sideX: 672, sideWidth: 221, tableBottom: 280, bodyBottom: 381 };

  test("keeps it in the column, under the table, where there is room", () => {
    const layout = wideActionsLayout({
      sideX: 1062,
      sideWidth: 330,
      tableBottom: 380,
      bodyBottom: 852,
      actions: 4,
      lastIsBack: true,
    });
    expectClean(layout, { width: 1440, height: 900 });
    expect(layout.actions[3]!.width).toBe(330);
    expect(layout.back.y).toBeGreaterThan(layout.actions[3]!.y);
    expect(layout.overflow).toBe(0);
  });

  test("on a phone held sideways it shares Back to title's row, so the column grows no taller for it", () => {
    const without = wideActionsLayout({ ...sideways, actions: 3 });
    const layout = wideActionsLayout({ ...sideways, actions: 4, lastIsBack: true });
    expectClean(layout, { width: 924, height: 412 });
    expect(layout.actions[0]!.y).toBe(without.actions[0]!.y);
    expect(layout.actions[3]!.y).toBe(layout.back.y);
    expect(layout.actions[3]!.x + layout.actions[3]!.width).toBeLessThan(layout.back.x);
    expect(layout.back.x + layout.back.width).toBeCloseTo(sideways.sideX + sideways.sideWidth);
  });

  test("a last action that is not a way back keeps its own row", () => {
    const layout = wideActionsLayout({ ...sideways, actions: 4 });
    expect(layout.back.y).toBeGreaterThan(layout.actions[3]!.y);
  });
});

describe("tallActionsLayout with three rematch buttons", () => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
    { width: 768, height: 1024 },
  ]) {
    test(`stays on screen with room above at ${size.width}x${size.height}`, () => {
      const layout = tallActionsLayout({
        pad: 16,
        column: size.width - 32,
        ...size,
        top: size.height * 0.55,
        actions: THREE,
      });
      expectClean(layout, size);
      expect(layout.actions).toHaveLength(THREE);
      expect(layout.actions[0]!.width).toBe(size.width - 32);
      expect(layout.overflow).toBe(0);
    });
  }

  test("reports how far the content reaches into the buttons instead of moving them off screen", () => {
    const size = { width: 360, height: 740 };
    const layout = tallActionsLayout({ pad: 16, column: 328, ...size, top: 650, actions: THREE });
    expectClean(layout, size);
    expect(layout.overflow).toBeGreaterThan(0);
  });

  test("two rematch buttons (every other game) still fit with Back to title in one row", () => {
    const layout = tallActionsLayout({ pad: 16, column: 358, width: 390, height: 844, top: 400, actions: 2 });
    expect(layout.back.y).toBe(layout.actions[1]!.y);
    expectClean(layout, { width: 390, height: 844 });
  });
});

describe("beatsPanelHeight", () => {
  test("is a short strip for one line, grows with the lines and stops at the room it has", () => {
    const one = beatsPanelHeight([14], 440);
    const two = beatsPanelHeight([14, 14], 440);
    expect(one).toBeLessThan(160);
    expect(two).toBe(one + 26 + 12);
    expect(
      beatsPanelHeight(
        Array.from({ length: 30 }, () => 14),
        440,
      ),
    ).toBe(440);
    expect(beatsPanelHeight([], 440)).toBe(beatsPanelHeight([14], 440));
    expect(beatsPanelHeight([14], 80)).toBe(80);
  });
});

describe("tableRowsShown (#1521)", () => {
  test("keeps every row the buttons leave clear, and only those", () => {
    // Four hero rows ending at 250, 280, 310 and 340 under a heading; each row's panel ends 8px below it.
    expect(tableRowsShown([250, 280, 310, 340], 400)).toBe(4);
    expect(tableRowsShown([250, 280, 310, 340], 300)).toBe(2);
    expect(tableRowsShown([250, 280, 310, 340], 261)).toBe(0);
  });

  test("a column only a few pixels short of its roomy gap loses no hero", () => {
    // The panel ends at 348; the buttons start 13px under it, inside the layout's 14px gap but clear of the panel.
    const layout = wideActionsLayout({
      sideX: 1000,
      sideWidth: 300,
      tableBottom: 348,
      bodyBottom: 361 + 194,
      actions: 3,
    });
    expect(layout.overflow).toBeGreaterThan(0);
    expect(tableRowsShown([250, 280, 310, 340], firstTopOf(layout))).toBe(4);
  });

  test("on a phone held sideways with a one-hero table, the table goes when the buttons cover its row", () => {
    const layout = wideActionsLayout({
      sideX: 672,
      sideWidth: 221,
      tableBottom: 280,
      bodyBottom: 381,
      actions: 4,
      lastIsBack: true,
    });
    expect(tableRowsShown([272], firstTopOf(layout))).toBe(0);
  });

  test("a desktop with room keeps the whole table", () => {
    const layout = wideActionsLayout({ sideX: 1062, sideWidth: 330, tableBottom: 380, bodyBottom: 852, actions: 4 });
    expect(layout.overflow).toBe(0);
    expect(tableRowsShown([300, 330, 360, 372], firstTopOf(layout))).toBe(4);
  });
});
