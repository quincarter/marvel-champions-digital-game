import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  dockAsksInterrupt,
  stepPanelLayout,
  VILLAIN_LOW_DOCK,
  VILLAIN_SHORT_DOCK,
  type StepPanelShape,
} from "./loose-villain-panel-layout.js";

const PANELS: readonly (readonly [StepPanelShape, number, number])[] = [
  ["side", 440, 724],
  ["side", 480, 776],
  ["side", 580, 856],
  ["side", 740, 856],
  ["dock", 768, VILLAIN_SHORT_DOCK],
  ["dock", 820, VILLAIN_SHORT_DOCK],
];

describe.each(PANELS)("the step panel: %s %i wide", (shape, width, height) => {
  const panel: Rect = { x: 100, y: 44, width, height };

  it.each([0, 2, 4])("keeps every part inside and no two presses over each other, %i choices", (choices) => {
    const at = stepPanelLayout(shape, panel, { choices, second: choices === 0 });
    const presses = [at.auto, at.hide, at.skip, at.log, at.again, ...at.choices, ...(choices ? [] : [at.primary])];
    if (!choices) presses.push(at.second);
    for (const rect of [...presses, ...at.steps, at.card]) {
      expect(rect.width).toBeGreaterThan(30);
      expect(rect.height).toBeGreaterThanOrEqual(26);
      expect(rect.x).toBeGreaterThanOrEqual(panel.x);
      expect(rect.x + rect.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      expect(rect.y + rect.height).toBeLessThanOrEqual(panel.y + panel.height);
    }
    const solid = [...presses, ...at.steps];
    solid.forEach((rect, index) => {
      for (const other of solid.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
    });
  });
});

describe("the dock with several choices and a second answer", () => {
  it.each([158, 300])("lays none of the presses over another, %i tall", (height) => {
    for (const width of [768, 820])
      for (const choices of [2, 3, 4]) {
        const at = stepPanelLayout("dock", { x: 0, y: 0, width, height }, { choices, second: true });
        const presses = [...at.choices, at.primary, at.second, at.auto, at.skip, at.hide, at.log, at.details];
        presses.forEach((rect, index) => {
          expect(rect.width).toBeGreaterThan(30);
          for (const other of presses.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
        });
      }
  });
});

describe.each([
  ["upright, small", 375, VILLAIN_SHORT_DOCK],
  ["upright", 412, VILLAIN_SHORT_DOCK],
  ["sideways, small", 667, VILLAIN_LOW_DOCK],
  ["sideways", 924, VILLAIN_LOW_DOCK],
  ["sideways, opened", 860, 140],
])("the dock on a phone %s", (_name, width, height) => {
  const panel: Rect = { x: 0, y: 200, width, height };

  it.each([
    [0, false],
    [0, true],
    [2, false],
    [4, true],
    [5, true],
  ])("keeps every press apart and big enough to hit, %i choices, second answer: %s", (choices, second) => {
    const at = stepPanelLayout("dock", panel, { choices, second });
    const answers = [...at.choices, at.again, ...(choices ? [] : [at.primary]), ...(second ? [at.second] : [])];
    expect(at.choices).toHaveLength(choices);
    for (const rect of answers) {
      expect(rect.width).toBeGreaterThanOrEqual(56);
      expect(rect.height).toBeGreaterThanOrEqual(38);
    }
    const parts = [...answers, ...at.steps, at.auto, at.skip, at.hide, at.log, at.details, at.card, at.headline];
    parts.forEach((rect, index) => {
      expect(rect.x).toBeGreaterThanOrEqual(panel.x);
      expect(rect.y).toBeGreaterThanOrEqual(panel.y);
      expect(rect.x + rect.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      expect(rect.y + rect.height).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
      for (const other of parts.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
    });
  });
});

describe("the side panel's box of choices", () => {
  it.each([
    [440, 676],
    [440, 724],
    [541, 724],
  ])("never covers the headline or the card, %i by %i", (width, height) => {
    for (const choices of [1, 2, 3, 4, 5, 6])
      for (const second of [false, true]) {
        const at = stepPanelLayout("side", { x: 0, y: 0, width, height }, { choices, second });
        expect(at.box.y).toBeGreaterThanOrEqual(at.headline.y + at.headline.height);
        expect(at.card.y + at.card.height).toBeLessThanOrEqual(at.box.y);
        expect(at.card.height).toBeGreaterThanOrEqual(60);
      }
  });
});

describe("whether the dock can ask about interrupts", () => {
  const WARNING = "This damage is a cost. Unless you take all of it, the thwart won't happen.";
  const at = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });

  it("asks about one in the short dock, warning and all, on an upright phone", () => {
    expect(dockAsksInterrupt(at(375, 158), 1, WARNING)).toBe(true);
  });

  it("asks about two upright only once it is opened", () => {
    expect(dockAsksInterrupt(at(375, 158), 2, null)).toBe(false);
    expect(dockAsksInterrupt(at(375, 192), 2, null)).toBe(true);
  });

  it("never hides the warning sideways, or squeezes many answers", () => {
    expect(dockAsksInterrupt(at(667, 88), 1, null)).toBe(true);
    for (const height of [88, 140]) expect(dockAsksInterrupt(at(667, height), 3, WARNING)).toBe(false);
    expect(dockAsksInterrupt(at(667, 88), 2, WARNING)).toBe(false);
    expect(dockAsksInterrupt(at(375, 192), 7, null)).toBe(false);
  });

  it("keeps a tablet's short dock for three", () => {
    expect(dockAsksInterrupt(at(820, 158), 3, WARNING)).toBe(true);
  });
});
