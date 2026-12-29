import { describe, expect, it, test } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  stepPanelFits,
  stepPanelLayout,
  VILLAIN_OPEN_DOCK,
  VILLAIN_SHORT_DOCK,
  type StepPanelShape,
} from "./loose-villain-panel-layout.js";
import { stepPanelContent, stepPanelNeedsOf, type StepFacts } from "./loose-villain-panel-model.js";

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

// Couch windows and short desktops, down to 889 x 500: the panel is the window less 44 of chrome.
test.each([456, 466, 496, 505, 556, 560, 573, 604, 620])(
  "a side panel %i tall lays nothing over anything",
  (height) => {
    for (const choices of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const needs = { choices, second: true };
      const panel = { x: 0, y: 34, width: 440, height };
      const at = stepPanelLayout("side", panel, needs);
      expect(stepPanelFits("side", panel, needs)).toBe(true);
      expect(at.box.y).toBeGreaterThanOrEqual(at.steps[4]!.y + at.steps[4]!.height);
      if (at.headline.height > 0) {
        expect(at.headline.height).toBeGreaterThanOrEqual(25);
        expect(at.headline.y + at.headline.height).toBeLessThanOrEqual(at.box.y);
      }
      if (at.card.width > 0) {
        expect(at.card.width).toBeGreaterThanOrEqual(40);
        expect(at.card.y + at.card.height).toBeLessThanOrEqual(at.box.y);
      }
      if (choices < 7) expect(at.headline.height).toBeGreaterThanOrEqual(25);
    }
  },
);

// A press that picks must never be followed by one that lands on Confirm by accident (a double-click).
test("picking a defender or an enemy moves no choice, and Confirm comes up where none was", () => {
  const facts: StepFacts = {
    happening: { headline: "Rhino attacks you", lines: [], card: null },
    unsaid: null,
    heldBoost: null,
    revealed: null,
    defend: null,
    order: null,
    interrupt: null,
    gate: null,
    flipWaits: false,
    cardHeld: false,
    following: false,
    waitingOn: null,
  };
  const panels: (readonly [StepPanelShape, number, number])[] = [
    ...[456, 496, 560, 604, 724, 856].map((height) => ["side", 440, height] as const),
    ["dock", 768, VILLAIN_SHORT_DOCK],
    ["dock", 768, VILLAIN_OPEN_DOCK],
  ];
  for (const [shape, width, height] of panels)
    for (const count of [1, 2, 3, 4, 5, 6]) {
      const ids = Array.from({ length: count }, (_, index) => `o${index}`);
      const defend = (picked: string | null): StepFacts => ({
        ...facts,
        defend: {
          headline: "Rhino attacks you",
          card: "rhino" as never,
          picked,
          lines: [],
          options: ids.map((optionId) => ({
            optionId,
            label: "Defend",
            name: "Ally",
            damage: "2",
            short: "",
            lines: [],
          })),
        },
      });
      const order = (picked: string[]): StepFacts => ({
        ...facts,
        order: {
          options: ids.map((optionId) => ({ optionId, instanceId: optionId as never, name: optionId })),
          picked,
          min: 1,
          max: 1,
          headline: "Who goes first?",
          decider: "",
          line: "",
          later: false,
        },
      });
      for (const [before, after] of [
        [defend(null), defend("o0")],
        [order([]), order(["o0"])],
      ]) {
        const panel = { x: 0, y: 34, width, height };
        const layoutOf = (given: StepFacts) => stepPanelLayout(shape, panel, stepPanelNeedsOf(stepPanelContent(given)));
        const none = layoutOf(before!);
        const one = layoutOf(after!);
        expect(stepPanelContent(after!).primary).not.toBeNull();
        expect(one.choices).toEqual(none.choices);
        for (const choice of none.choices) expect(rectsOverlap(choice, one.primary)).toBe(false);
      }
    }
});
