import { describe, expect, it } from "vitest";
import { hit } from "../tokens.js";
import { rectsOverlap, type Rect } from "./layout.js";
import {
  closeUpSteps,
  saysShort,
  promptBoxLayout,
  promptPips,
  spreadBox,
  spreadHeld,
  type PromptBoxLayout,
  type PromptBoxParts,
} from "./prompt-box-layout.js";

const BOX: Rect = { x: 1000, y: 750, width: 340, height: 138 };

const parts = (layout: PromptBoxLayout): Rect[] => [
  layout.title,
  ...layout.lines,
  ...(layout.stepper ? [layout.stepper.less, layout.stepper.value, layout.stepper.more] : []),
  ...layout.options,
  ...layout.notes,
  ...(layout.progress ? [layout.progress] : []),
  ...layout.buttons,
];

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

const CASES: Readonly<Record<string, PromptBoxParts>> = {
  payment: { title: 22, lines: [34], progress: 130, buttons: [96, 96] },
  "a long Pay label": { title: 22, lines: [34, 17], progress: 130, buttons: [200, 96] },
  "an X cost with everything said": {
    title: 22,
    lines: [34, 17, 34, 17, 17],
    stepper: true,
    options: { count: 2, minWidth: 130, note: 0 },
    progress: 90,
    buttons: [96, 96],
  },
  "two long buttons": { title: 22, lines: [17], buttons: [200, 132] },
  "a count beside the way out under a long button": { title: 22, lines: [17], progress: 90, buttons: [200, 132] },
  "who attacks": { title: 22, lines: [], options: { count: 3, minWidth: 130, note: 16 }, buttons: [96] },
  "many counts": { title: 22, lines: [], options: { count: 12, minWidth: 48, note: 0 }, buttons: [96] },
  "a phone's target question": { title: 22, lines: [15, 30], buttons: [96], beside: true },
  "a phone's payment": { title: 22, lines: [15], buttons: [68, 84], beside: true, lead: 44 },
  "a phone's X cost with a reduction": {
    title: 22,
    lines: [15, 15, 15, 15],
    stepper: true,
    options: { count: 1, minWidth: 130, note: 0 },
    buttons: [68, 84],
    beside: true,
    lead: 44,
  },
  "a title alone": { title: 44, lines: [], buttons: [96] },
};

describe.each(Object.entries(CASES))("the prompt box for %s", (_name, asked) => {
  const layout = promptBoxLayout(BOX, asked);

  it("keeps its bottom edge and is never smaller than the box", () => {
    expect(layout.rect.y + layout.rect.height).toBe(BOX.y + BOX.height);
    expect(layout.rect.height).toBeGreaterThanOrEqual(BOX.height);
    expect([layout.rect.x, layout.rect.width]).toEqual([BOX.x, BOX.width]);
  });

  it("holds every part, none over another", () => {
    const all = parts(layout);
    for (const rect of all) expect(inside(rect, layout.rect)).toBe(true);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(rectsOverlap(a, b)).toBe(false);
  });

  it("gives every control the touch target", () => {
    for (const rect of [...layout.options, ...layout.buttons]) {
      expect(rect.height).toBeGreaterThanOrEqual(hit.target);
      expect(rect.width).toBeGreaterThanOrEqual(hit.target);
    }
  });
});

describe("the prompt box's foot", () => {
  it("puts the buttons at the bottom right and the progress beside them when both fit", () => {
    const layout = promptBoxLayout(BOX, { title: 22, lines: [17], progress: 120, buttons: [96] });
    expect(layout.rect).toEqual(BOX);
    expect(layout.progress!.y).toBe(layout.buttons[0]!.y);
    expect(layout.buttons[0]!.x + layout.buttons[0]!.width).toBe(BOX.x + BOX.width - 12);
  });

  it("gives the progress a row of its own when they do not", () => {
    const layout = promptBoxLayout(BOX, CASES["a long Pay label"]!);
    expect(layout.progress!.y).toBeLessThan(layout.buttons[0]!.y);
  });
});

it("keeps the stepper inside a 216px box", () => {
  const box: Rect = { ...BOX, width: 216 };
  const layout = promptBoxLayout(box, CASES["an X cost with everything said"]!);
  for (const rect of parts(layout)) expect(inside(rect, layout.rect)).toBe(true);
  expect(layout.stepper!.value.width).toBe(64);
});

it("draws pips only for a plain cost of six or fewer", () => {
  expect(promptPips(3, "3")).toBe(3);
  expect(promptPips(6, "6")).toBe(6);
  expect(promptPips(7, "7")).toBe(0);
  expect(promptPips(2, "1–2")).toBe(0);
});

describe("a box as wide as a row", () => {
  const row: Rect = { x: 0, y: 1000, width: 820, height: 84 };
  const paying = promptBoxLayout(row, { title: 22, lines: [19], progress: 130, buttons: [96, 96] });

  it("stands the words beside the progress and the buttons, no taller than the box", () => {
    expect(paying.rect).toEqual(row);
    for (const words of [paying.title, ...paying.lines]) expect(words.x + words.width).toBeLessThan(paying.progress!.x);
    expect(paying.progress!.x + paying.progress!.width).toBeLessThan(paying.buttons[0]!.x);
    for (const part of parts(paying)) expect(inside(part, paying.rect)).toBe(true);
  });
});

it("puts a narrow box's count beside its stepper when it would need a row of its own", () => {
  const narrow: Rect = { x: 737, y: 628, width: 287, height: 138 };
  const layout = promptBoxLayout(narrow, { title: 26, lines: [19], stepper: true, progress: 92, buttons: [96, 96] });
  expect(layout.progress!.y).toBe(layout.stepper!.less.y);
  expect(layout.progress!.x).toBeGreaterThan(layout.stepper!.more.x + layout.stepper!.more.width);
  expect(layout.stepper!.value.width).toBeGreaterThanOrEqual(36);
  for (const part of parts(layout)) expect(inside(part, layout.rect)).toBe(true);
});

describe("spreading the box over the hand", () => {
  const box = { x: 1040, y: 720, width: 400, height: 180, reach: 400 };

  it("leaves a box that holds its question where it is", () => {
    expect(spreadBox(box, 180)).toBeNull();
    expect(spreadBox({ x: 1040, y: 720, width: 400, height: 180 }, 300)).toBeNull();
  });

  it("goes as far as it may, on the same bottom edge, once it does not", () => {
    expect(spreadBox(box, 181)).toEqual({ x: 400, y: 900, width: 1040, height: 0 });
  });
});

describe("a question drawn again while it stands", () => {
  const corner = { x: 1200, y: 700, width: 240, height: 160, reach: 300 };

  it("spreads once an answer is taller than the corner", () => {
    expect(spreadHeld(corner, 160, false)).toBeNull();
    expect(spreadHeld(corner, 200, false)).toMatchObject({ x: 300, width: 1140 });
  });

  it("stays spread when the next answer would have fitted the corner", () => {
    expect(spreadHeld(corner, 90, true)).toEqual(spreadBox(corner, 200));
  });
});

describe("a box that closes up", () => {
  const corner = { x: 1060, y: 582, width: 220, height: 138 };
  const parts = {
    title: 24,
    lines: [],
    options: { count: 1, minWidth: 96, note: 0 },
    progress: 130,
    buttons: [96, 132],
  };

  it("holds a title with its count, one choice and the buttons in a short corner", () => {
    const box = promptBoxLayout(corner, { ...parts, progress: 55, compact: { title: true } });
    expect(box.rect).toEqual(corner);
    expect(box.progress!.y).toBe(box.title.y);
    expect(box.title.x + box.title.width).toBeLessThanOrEqual(box.progress!.x);
    for (const button of [...box.options, ...box.buttons]) expect(button.height).toBeGreaterThanOrEqual(44);
    const lowest = box.options[0]!.y + box.options[0]!.height;
    expect(box.buttons[0]!.y).toBeGreaterThanOrEqual(lowest);
  });

  it("gives the count a lower row of its own", () => {
    const tall = { ...corner, height: 162 };
    expect(promptBoxLayout(tall, { ...parts, compact: {} }).rect).toEqual(tall);
    expect(promptBoxLayout(tall, parts).rect.height).toBeGreaterThan(162);
  });

  it("takes narrower buttons and count before the count leaves their row", () => {
    const wide = { x: 0, y: 500, width: 340, height: 100 };
    const asked = { title: 24, lines: [], progress: 143, buttons: [96, 132] };
    const box = promptBoxLayout(wide, { ...asked, least: { progress: 113, buttons: [80, 104] } });
    expect(box.tight).toBe(true);
    expect(box.progress!.y).toBe(box.buttons[0]!.y);
    expect(box.progress!.x + 113).toBeLessThanOrEqual(box.buttons[0]!.x);
  });
});

describe("a row of the mode's own", () => {
  it.each([
    ["a corner", 340, undefined],
    ["a row across an upright tablet, short of the count and the buttons", 768, undefined],
    ["a phone's foot, under the buttons", 375, true],
  ] as const)("is as tall as it needs across the width it is drawn in: %s", (_name, width, beside) => {
    const asked: number[] = [];
    const strip = (across: number): number => {
      asked.push(across);
      return across < 500 ? 63 : 20;
    };
    const box = { x: 0, y: 700, width, height: 100 };
    const layout = promptBoxLayout(box, {
      title: 22,
      lines: [15],
      progress: beside ? 0 : 130,
      buttons: [96, 96],
      strip,
      ...(beside ? { beside } : {}),
    });
    expect(asked).toEqual([layout.strip!.width]);
    expect(layout.strip!.height).toBe(strip(layout.strip!.width));
    for (const button of layout.buttons) expect(rectsOverlap(layout.strip!, button)).toBe(false);
  });

  it.each([
    ["its stepper", { stepper: true }, "stepper"],
    ["its one choice", { options: { count: 1, minWidth: 130, note: 0 } }, "choice"],
  ] as const)("stands beside %s on a phone, adding only what it is taller by", (_name, rows, what) => {
    const box = { x: 0, y: 500, width: 375, height: 100 };
    const parts = { title: 22, lines: [15, 30], buttons: [72, 84], beside: true, ...rows };
    const without = promptBoxLayout(box, parts);
    const layout = promptBoxLayout(box, { ...parts, strip: () => 62, stripWanted: 144 });
    const strip = layout.strip!;
    const joined = what === "stepper" ? [layout.stepper!.less, layout.stepper!.more] : layout.options;
    for (const rect of [...joined, ...layout.buttons]) expect(rectsOverlap(strip, rect)).toBe(false);
    expect(strip.width).toBe(144);
    expect(strip.x + strip.width).toBeLessThanOrEqual(box.width);
    expect(strip.y + strip.height).toBeLessThanOrEqual(layout.rect.y + layout.rect.height);
    for (const rect of joined) {
      expect(rect.width).toBeGreaterThanOrEqual(hit.target);
      expect(rect.y).toBeGreaterThanOrEqual(strip.y);
      expect(rect.y + rect.height).toBeLessThanOrEqual(strip.y + strip.height);
    }
    expect(layout.rect.height - without.rect.height).toBeLessThanOrEqual(62 - hit.target);
  });
});

describe("a box closing up", () => {
  const lines = [{ text: "tap", optional: 1 }, { text: "owed" }];

  it("says the needed lines short, wrapped and then on one line, before it covers the cards", () => {
    const steps = closeUpSteps(lines, false);
    expect(steps.map((step) => [step.lines.length, step.oneLine, step.brief])).toEqual([
      [2, false, false],
      [1, false, false],
      [1, false, true],
      [1, true, true],
    ]);
    const counted = closeUpSteps(lines, true).slice(steps.length);
    expect(counted.map((step) => [step.title, step.brief])).toEqual([
      [true, true],
      [true, true],
    ]);
  });

  it("says a short form past four rows, or in a brief step whatever the rows", () => {
    expect([saysShort(4, false), saysShort(5, false), saysShort(1, true)]).toEqual([false, true, true]);
  });
});

describe("a picture taller than the words beside it", () => {
  it("lies wholly over the choices", () => {
    const options = { count: 2, minWidth: 130, note: 0 };
    const layout = promptBoxLayout(BOX, { title: 20, lines: [14], options, buttons: [96], lead: 64, leadHeight: 78 });
    for (const option of layout.options) expect(option.y).toBeGreaterThanOrEqual(layout.title.y + 78);
    for (const part of parts(layout)) expect(inside(part, layout.rect)).toBe(true);
    for (const option of layout.options) expect(rectsOverlap(option, layout.buttons[0]!)).toBe(false);
  });
});
