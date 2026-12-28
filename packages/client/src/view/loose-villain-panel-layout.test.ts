import { describe, expect, it, test } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  dockAsksInterrupt,
  dockSteps,
  sentenceDockHeight,
  stepPanelFits,
  stepPanelLayout,
  VILLAIN_LOW_DOCK,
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
    const controls = [at.auto, at.skip, at.hide, at.log, at.details];
    const { steps, details } = dockSteps(at.stepsRow, 1, at.menu.width > 0 ? 52 : 0);
    // Upright the controls take the steps' place while their button is on; sideways both are out.
    const rows =
      at.menu.width > 0
        ? [
            [...controls, at.menu],
            [...steps, details, at.menu],
          ]
        : [[...controls, ...steps]];
    for (const step of steps) expect(step.width).toBeGreaterThanOrEqual(26);
    expect(steps[1]!.width, "the step it is at has room for its name").toBeGreaterThanOrEqual(90);
    for (const row of rows) apart([...answers, ...row, at.card, at.headline], panel);
  });
});

/** Every part inside the panel and none over another. */
function apart(parts: readonly Rect[], panel: Rect): void {
  parts.forEach((rect, index) => {
    expect(rect.x).toBeGreaterThanOrEqual(panel.x);
    expect(rect.y).toBeGreaterThanOrEqual(panel.y);
    expect(rect.x + rect.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
    expect(rect.y + rect.height).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
    for (const other of parts.slice(index + 1)) expect(rectsOverlap(rect, other)).toBe(false);
  });
}

it.each([2, 3])("gives each of %i options in words a row as wide as an upright phone's dock", (choices) => {
  const panel = { x: 0, y: 0, width: 375, height: sentenceDockHeight(choices) };
  const at = stepPanelLayout("dock", panel, { choices, second: false, rows: true });
  for (const row of at.choices) expect(row).toMatchObject({ width: 359, height: 40 });
  expect(at.text.height, "two lines of the card's own words over them").toBeGreaterThanOrEqual(36);
  const { steps, details } = dockSteps(at.stepsRow, 3, 52);
  apart([...steps, details, at.menu, at.card, at.headline, ...at.choices, at.primary], panel);
});

it("gives a dock's answers the whole foot while there is nothing to show again", () => {
  for (const panel of [
    { x: 0, y: 0, width: 375, height: VILLAIN_SHORT_DOCK },
    { x: 0, y: 0, width: 667, height: VILLAIN_LOW_DOCK },
  ])
    for (const second of [false, true]) {
      const at = stepPanelLayout("dock", panel, { choices: 0, second, again: false });
      const last = second ? at.second : at.primary;
      expect(last.x + last.width).toBeCloseTo(panel.width - 8);
    }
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
    attack: null,
    unsaid: null,
    heldBoost: null,
    revealed: null,
    defend: null,
    order: null,
    chooseOne: null,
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
          more: [],
          options: ids.map((optionId) => ({
            optionId,
            label: "Defend",
            card: optionId as never,
            amount: "2",
            facts: [],
            lines: [],
          })),
        },
      });
      const order = (picked: string[]): StepFacts => ({
        ...facts,
        order: {
          options: ids.map((optionId) => ({ optionId, instanceId: optionId as never, name: optionId, rulesText: "" })),
          picked,
          min: 1,
          max: 1,
          headline: "Who goes first?",
          decider: "",
          line: "",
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
