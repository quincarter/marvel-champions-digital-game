import { describe, expect, test } from "vitest";
import type { FormFactor, Rect } from "./layout.js";
import { lineStopRect, recapListLayout, type RecapListLayoutInput } from "./villain-recap-list-layout.js";
import { pageStep } from "./spatial-nav.js";

const SCREENS: readonly (readonly [FormFactor, number, number])[] = [
  ["phone", 375, 667],
  ["phone", 412, 924],
  ["phoneLandscape", 667, 375],
  ["tabletPortrait", 768, 1024],
  ["tabletLandscape", 1024, 768],
  ["desktop", 1440, 900],
];

const input = (
  formFactor: FormFactor,
  width: number,
  height: number,
  more: Partial<RecapListLayoutInput> = {},
): RecapListLayoutInput => ({
  bounds: { x: 0, y: 0, width, height },
  formFactor,
  docked: false,
  figureCount: 3,
  factsHeight: 30,
  withAgain: true,
  followed: false,
  noteHeight: 0,
  closeWidth: 44,
  ...more,
});

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function check(given: RecapListLayoutInput): void {
  const layout = recapListLayout(given);
  const parts = [
    layout.title,
    layout.close,
    layout.viewSwitch,
    layout.fullLog,
    ...layout.figures,
    layout.facts,
    layout.note,
    layout.list,
    layout.toggle,
    layout.cta,
    ...(layout.again ? [layout.again] : []),
  ].filter((rect) => rect.width > 0 && rect.height > 0);
  for (const rect of parts) {
    expect(rect.x).toBeGreaterThanOrEqual(layout.sheet.x);
    expect(rect.x + rect.width).toBeLessThanOrEqual(layout.sheet.x + layout.sheet.width + 0.5);
    expect(rect.y + rect.height).toBeLessThanOrEqual(layout.sheet.y + layout.sheet.height + 0.5);
  }
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
  // Two rows of lines at the least.
  expect(layout.list.height).toBeGreaterThanOrEqual(112);
  // A figure holds its name and its number.
  for (const figure of layout.figures) expect(figure.height).toBeGreaterThanOrEqual(44);
  for (const rect of [layout.close, layout.viewSwitch, layout.fullLog, layout.cta])
    expect(rect.height).toBeGreaterThanOrEqual(44);
}

describe("recapListLayout", () => {
  for (const [formFactor, width, height] of SCREENS) {
    test(`keeps every part apart and inside the sheet at ${width}x${height}`, () => {
      check(input(formFactor, width, height));
      check(input(formFactor, width, height, { figureCount: 6 }));
    });
  }

  test("fits a narrow rail and a tablet's foot, docked", () => {
    check(input("desktop", 340, 844, { docked: true, closeWidth: 132 }));
    check(input("tabletLandscape", 1024, 370, { docked: true, closeWidth: 132 }));
    check(input("phoneLandscape", 860, 360, { figureCount: 6 }));
  });

  test("keeps a guest's note and the toggle off five and six figures, held sideways and at a tablet's foot", () => {
    for (const figureCount of [5, 6]) {
      for (const followed of [true, false]) {
        for (const noteHeight of [0, 30]) {
          const more = { figureCount, followed, noteHeight };
          check(input("phoneLandscape", 667, 375, more));
          check(input("phoneLandscape", 860, 360, more));
          check(input("tabletLandscape", 1024, 340, { ...more, docked: true, closeWidth: 132 }));
        }
      }
    }
  });

  test("a desktop's sheet is a centred column; a phone's is the screen", () => {
    const desktop = recapListLayout(input("desktop", 1440, 900)).sheet;
    expect(desktop.width).toBe(640);
    expect(desktop.x).toBe(400);
    expect(recapListLayout(input("phone", 375, 667)).sheet).toEqual({ x: 0, y: 0, width: 375, height: 667 });
  });
});

describe("lineStopRect", () => {
  const row = (y: number, height: number) => ({ x: 0, y, width: 600, height });
  const boost = (i: number) => ({ rect: { x: 100 + i * 44, y: 40, width: 44, height: 44 } });
  const boosts = [boost(0), boost(1)];
  const rects: Record<string, Rect> = {
    line: lineStopRect(row(0, 92), boosts),
    first: boosts[0]!.rect,
    second: boosts[1]!.rect,
    next: lineStopRect(row(92, 56), []),
  };
  const step = (from: string, direction: "up" | "down" | "left" | "right") =>
    pageStep(Object.keys(rects), (key) => ({ rect: rects[key]!, view: null, inPage: true }), from, direction);

  test("reaches a line's boost cards by d-pad, and leaves them again", () => {
    // Down lands on the card nearest the middle of the line; Left and Right reach the others.
    expect(step("line", "down")).toBe("second");
    expect(step("second", "left")).toBe("first");
    expect(step("first", "right")).toBe("second");
    expect(step("first", "up")).toBe("line");
    expect(step("second", "down")).toBe("next");
    expect(step("next", "up")).toBe("second");
  });
});
