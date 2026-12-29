import { describe, expect, it, test } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  askingDockHeight,
  dockAsksInterrupt,
  dockPictures,
  dockSteps,
  sentenceDockHeight,
  stepPanelFits,
  stepPanelLayout,
  TILE_PICTURED,
  VILLAIN_LOW_DOCK,
  VILLAIN_STAMPED_DOCK,
  VILLAIN_OPEN_DOCK,
  VILLAIN_SHORT_DOCK,
  VILLAIN_SHORT_TABLE_DOCK,
  type StepPanelLayout,
  type StepPanelShape,
} from "./loose-villain-panel-layout.js";
import { stepPanelContent, stepPanelNeedsOf, type StepFacts } from "./loose-villain-panel-model.js";

/** The presses of a dock or side panel that stand together while nothing is folded. */
const pressesOf = (at: StepPanelLayout, choices: number): Rect[] => [
  at.auto,
  at.hide,
  at.skip,
  at.log,
  at.again,
  ...at.choices,
  at.primary,
  ...(choices ? [] : [at.second]),
];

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
    const presses = pressesOf(at, choices);
    // A dock that asks gives the answers its card's room; an attack is pictured over or beside them.
    const card = shape === "dock" && choices > 0 ? [] : [at.card];
    for (const rect of [...presses, ...at.steps, ...card]) {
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

/** A thumb still finds an answer this high; the dock grows for more (`askingDockHeight`). */
const ANSWER_LEAST = 38;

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
    // "Show that again" stands beside the named button, or with the controls while the dock asks.
    const beside = choices ? [] : [at.again];
    const answers = [...at.choices, ...beside, at.primary, ...(second ? [at.second] : [])];
    expect(at.choices).toHaveLength(choices);
    for (const rect of answers) {
      expect(rect.width).toBeGreaterThanOrEqual(56);
      expect(rect.height).toBeGreaterThanOrEqual(ANSWER_LEAST);
    }
    const controls = [at.auto, at.skip, at.log, at.details, ...(choices ? [at.again] : [])];
    for (const control of controls) expect(control.width).toBeGreaterThanOrEqual(44);
    const told = [...answers, ...(choices ? [] : [at.card]), at.headline];
    if (at.steps.length === 0) {
      // Sideways the phase's row gives way: Hide stays out, and the rest lies over all but the two buttons.
      apart([...told, at.menu, at.hide], panel);
      apart([...controls, at.menu, at.hide], panel);
      return;
    }
    const { steps, details } = dockSteps(at.stepsRow, 1, at.menu.width > 0 ? 52 : 0);
    // Upright the controls take the steps' place while their button is on; wider, both are out.
    const all = [...controls, at.hide];
    const rows =
      at.menu.width > 0
        ? [
            [...all, at.menu],
            [...steps, details, at.menu],
          ]
        : [[...all, ...steps]];
    for (const step of steps) expect(step.width).toBeGreaterThanOrEqual(26);
    expect(steps[1]!.width, "the step it is at has room for its name").toBeGreaterThanOrEqual(90);
    for (const row of rows) apart([...told, ...row], panel);
  });
});

it.each([129, 134, 140])("tells more once it is opened on a phone held sideways, %i tall", (height) => {
  const words = (panel: Rect): number => {
    const { text } = stepPanelLayout("dock", panel, { choices: 0, second: false });
    return text.height;
  };
  const closed = words({ x: 0, y: 0, width: 860, height: VILLAIN_LOW_DOCK });
  expect(words({ x: 0, y: 0, width: 860, height })).toBeGreaterThan(closed + 30);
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

it("holds a prevention's sum, health and both presses in a short upright phone's dock", () => {
  const height = askingDockHeight(1, true, 667);
  expect(height).toBe(226);
  const panel = { x: 0, y: 0, width: 375, height };
  const needs = { choices: 0, offer: true, second: true, worded: true, attack: true, sum: true, stamped: true };
  const at = stepPanelLayout("dock", panel, needs);
  expect(at.headline.height + at.text.height, "the question, its sum and the health at stake").toBeGreaterThanOrEqual(
    80,
  );
  expect(at.choices[0]!.height, "the plate, the name and a line of words").toBeGreaterThanOrEqual(76);
  for (const press of [at.primary, at.second]) expect(press.height).toBeGreaterThanOrEqual(ANSWER_LEAST);
  apart([at.headline, at.text, ...at.choices, at.primary, at.second], panel);
});

it.each([2, 3])("gives each of %i options in words a row as wide as an upright phone's dock", (choices) => {
  const panel = { x: 0, y: 0, width: 375, height: sentenceDockHeight(choices) };
  const at = stepPanelLayout("dock", panel, { choices, second: false, rows: true });
  for (const row of at.choices) expect(row).toMatchObject({ width: 359, height: 40 });
  expect(at.text.height, "two lines of the card's own words over them").toBeGreaterThanOrEqual(36);
  const { steps, details } = dockSteps(at.stepsRow, 3, 52);
  apart([...steps, details, at.menu, at.card, at.headline, ...at.choices, at.primary], panel);
});

it("gives a dock's answers the whole foot while there is nothing to show again", () => {
  for (const [width, height, end] of [
    [375, VILLAIN_SHORT_DOCK, 367],
    // Up to the two buttons at the end.
    [667, VILLAIN_LOW_DOCK, 611],
  ] as const)
    for (const second of [false, true]) {
      const at = stepPanelLayout("dock", { x: 0, y: 0, width, height }, { choices: 0, second, again: false });
      const last = second ? at.second : at.primary;
      expect(last.x + last.width).toBeCloseTo(end);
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

  it.each([
    [1, WARNING],
    [2, null],
    [3, null],
  ])("asks about %i upright once the dock has grown for it, and not before", (count, warning) => {
    expect(dockAsksInterrupt(at(375, VILLAIN_SHORT_DOCK), count, warning)).toBe(false);
    expect(dockAsksInterrupt(at(375, askingDockHeight(count)), count, warning)).toBe(true);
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

describe("the attack in a dock that asks", () => {
  it.each([
    ["an upright phone", 375, askingDockHeight(2), 40],
    ["a phone held sideways", 667, VILLAIN_LOW_DOCK, 72],
    ["a short table", 960, VILLAIN_SHORT_TABLE_DOCK, 90],
    ["an upright tablet", 820, VILLAIN_SHORT_DOCK, 80],
  ])("stands clear of every answer on %s", (_name, width, height, least) => {
    for (const choices of [2, 4]) {
      const panel: Rect = { x: 0, y: 300, width, height };
      const at = stepPanelLayout("dock", panel, { choices, second: false, attack: true });
      expect(at.attack.height).toBeGreaterThanOrEqual(least);
      const headline = at.headline.height > 0 ? [at.headline] : [];
      apart([at.attack, ...headline, ...at.choices, at.primary, ...at.steps], panel);
    }
  });

  it("gives its room on an upright phone to interrupts, whose words must be read", () => {
    const panel: Rect = { x: 0, y: 0, width: 375, height: askingDockHeight(2) };
    const at = stepPanelLayout("dock", panel, { choices: 2, second: true, attack: true, worded: true });
    expect(at.attack.height).toBe(0);
    for (const answer of at.choices) expect(answer.height).toBeGreaterThanOrEqual(60);
  });
});

describe("a dock that offers to prevent damage", () => {
  // The question's line, the sum's boxes and the health at stake.
  const TOLD = 20 + 2 + 22 + 2 + 18;

  it.each([1, 2, 3])("keeps the sum and the health at stake over %i answers on an upright phone", (tiles) => {
    const panel: Rect = { x: 0, y: 0, width: 375, height: askingDockHeight(tiles, true) };
    expect(panel.height, "as far as the dock grows on the shortest phone").toBeLessThanOrEqual(300);
    const needs = tiles === 1 ? { choices: 0, offer: true } : { choices: tiles };
    const at = stepPanelLayout("dock", panel, { ...needs, second: true, attack: true, worded: true, stamped: true });
    expect(at.text.y + at.text.height - at.headline.y).toBeGreaterThanOrEqual(TOLD);
    for (const answer of at.choices) expect(answer.height).toBeGreaterThanOrEqual(tiles === 3 ? 56 : 76);
    apart([at.headline, at.text, ...at.choices, at.primary, at.second], panel);
  });

  it("has two lines for the health at stake under the attack on an upright tablet", () => {
    const panel: Rect = { x: 0, y: 0, width: 820, height: VILLAIN_STAMPED_DOCK };
    const needs = { choices: 0, offer: true, second: true, attack: true, worded: true, stamped: true };
    const at = stepPanelLayout("dock", panel, needs);
    expect(at.attack.height).toBeGreaterThanOrEqual(84);
    expect(at.text.height).toBeGreaterThanOrEqual(36);
    apart([at.headline, at.attack, at.text, ...at.choices, at.primary, at.second], panel);
  });
});

describe("the pictures in a dock that asks", () => {
  it.each([
    ["the narrowest upright tablet", 768, VILLAIN_SHORT_DOCK, 4],
    ["an upright tablet", 820, VILLAIN_SHORT_DOCK, 5],
    ["an upright phone", 375, askingDockHeight(5), 5],
    ["a short table", 889, VILLAIN_SHORT_TABLE_DOCK, 4],
  ])("shows every answer's card on %s", (_name, width, height, choices) => {
    const at = stepPanelLayout("dock", { x: 0, y: 0, width, height }, { choices, second: false, attack: true });
    for (const answer of at.choices) {
      expect(answer.width).toBeGreaterThanOrEqual(TILE_PICTURED);
      expect(answer.height).toBeGreaterThanOrEqual(42);
    }
  });

  it("sends more answers than a phone held sideways can picture to the full screen", () => {
    const low: Rect = { x: 0, y: 0, width: 667, height: VILLAIN_LOW_DOCK };
    expect([2, 3, 4, 5].map((count) => dockPictures(low, count))).toEqual([true, true, false, false]);
  });

  it.each([
    ["an upright tablet", 820, VILLAIN_SHORT_DOCK],
    ["a phone held sideways", 667, VILLAIN_LOW_DOCK],
  ])("shows the card being revealed beside the question about it on %s", (_name, width, height) => {
    const panel: Rect = { x: 0, y: 0, width, height };
    const at = stepPanelLayout("dock", panel, { choices: 0, offer: true, second: true, worded: true, card: true });
    expect(at.card.height).toBeGreaterThanOrEqual(72);
    expect(at.headline.width).toBeGreaterThanOrEqual(90);
    apart([at.card, at.headline, ...at.choices, at.primary, at.second], panel);
  });

  it("asks no interrupt whose card it cannot picture", () => {
    expect(dockAsksInterrupt({ x: 0, y: 0, width: 667, height: VILLAIN_LOW_DOCK }, 2, null)).toBe(true);
    expect(dockAsksInterrupt({ x: 0, y: 0, width: 667, height: VILLAIN_LOW_DOCK }, 3, null)).toBe(false);
    expect(dockAsksInterrupt({ x: 0, y: 0, width: 860, height: VILLAIN_LOW_DOCK }, 5, null)).toBe(false);
  });

  it.each([1, 2, 3])("shows the card being revealed on an upright phone, over %i answers", (tiles) => {
    const panel: Rect = { x: 0, y: 0, width: 375, height: askingDockHeight(tiles) };
    const needs = tiles === 1 ? { choices: 0, offer: true } : { choices: tiles };
    const at = stepPanelLayout("dock", panel, { ...needs, second: true, worded: true, card: true });
    expect(at.card.height).toBeGreaterThanOrEqual(20);
    for (const answer of at.choices) expect(answer.height).toBeGreaterThanOrEqual(56);
    apart([at.card, at.headline, ...at.choices, at.primary, at.second], panel);
  });

  it("keeps a line for whose interrupt it is over the attack on a phone held sideways", () => {
    const panel: Rect = { x: 0, y: 0, width: 667, height: VILLAIN_LOW_DOCK };
    const needs = { choices: 2, second: true, attack: true, worded: true };
    expect(stepPanelLayout("dock", panel, needs).headline.height).toBe(0);
    const at = stepPanelLayout("dock", panel, { ...needs, named: true });
    expect(at.headline.height).toBeGreaterThan(0);
    expect(at.attack.height).toBeGreaterThanOrEqual(48);
    apart([at.headline, at.attack, ...at.choices, at.primary, at.second], panel);
  });
});
