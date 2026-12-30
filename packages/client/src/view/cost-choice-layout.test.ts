/**
 * The count bar's layout (`cost-choice-layout.ts`): at every phone, tablet and desktop width and for every count a
 * card prints (Power Man's 2 chi, We Are Groot's 4 growth, up to 10), no count reaches into Cancel or another count,
 * and none is narrower than a finger's 40 px (issue #856 review: four counts overlapped Cancel at 320 px).
 */
import { describe, expect, test } from "vitest";
import {
  MIN_COUNT_WIDTH,
  QUESTION_ROW,
  BRANCH_LABEL_INSET,
  MIN_WRAP_CELL,
  costBranchesLayout,
  costCountsLayout,
  costStepperLayout,
  type BarBox,
} from "./cost-choice-layout.js";

const ROW = 52;
const WIDTHS = [320, 375, 390, 412, 768, 1024, 1440];
const overlap = (a: BarBox, b: BarBox): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("costCountsLayout", () => {
  for (const width of WIDTHS) {
    for (let count = 1; count <= 10; count++) {
      test(`${count} counts on a ${width} px bar stay clear of Cancel and each other`, () => {
        const layout = costCountsLayout(width, ROW, count);
        expect(layout.counts).toHaveLength(count);
        layout.counts.forEach((box, i) => {
          expect(box.width).toBeGreaterThanOrEqual(MIN_COUNT_WIDTH);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height).toBeLessThanOrEqual(layout.height);
          expect(box.x + box.width, `count ${i + 1} ends before Cancel`).toBeLessThanOrEqual(layout.cancel.x);
          expect(overlap(box, layout.cancel)).toBe(false);
          layout.counts.slice(i + 1).forEach((other) => expect(overlap(box, other)).toBe(false));
        });
        // The question never sits under a count either.
        layout.counts.forEach((box) => expect(overlap(box, layout.question)).toBe(false));
      });
    }
  }

  test("Power Man's 2 counts sit beside the question on a phone, one bar tall", () => {
    const layout = costCountsLayout(390, ROW, 2);
    expect(layout.question.stacked).toBe(false);
    expect(layout.height).toBe(ROW);
  });

  test("We Are Groot's 4 counts on a 320 px phone put the question on its own line, at the bar's full width", () => {
    const layout = costCountsLayout(320, ROW, 4);
    expect(layout.question.stacked).toBe(true);
    expect(layout.question.width).toBe(320 - 24);
    expect(layout.height).toBeGreaterThan(ROW);
  });

  test("We Are Groot's 4 counts stay on one row beside the question on 375, 390 and 412 px phones", () => {
    for (const width of [375, 390, 412]) {
      const layout = costCountsLayout(width, ROW, 4);
      expect(layout.question.stacked, `${width} px`).toBe(false);
      expect(layout.height).toBe(ROW);
    }
  });

  test("ten counts on a phone wrap onto more rows rather than shrinking", () => {
    const layout = costCountsLayout(375, ROW, 10);
    const rows = new Set(layout.counts.map((box) => box.y)).size;
    expect(rows).toBeGreaterThan(1);
  });

  test("a desktop bar keeps everything on one row", () => {
    const layout = costCountsLayout(1440, ROW, 10);
    expect(layout.question.stacked).toBe(false);
    expect(layout.height).toBe(ROW);
  });
});

describe("costStepperLayout", () => {
  test("any number of quick numbers stays on the bar and off the rest at every width", () => {
    for (let width = 320; width <= 1600; width++) {
      for (let count = 1; count <= 6; count++) {
        const l = costStepperLayout(width, ROW, count);
        const boxes = [l.question, l.minus, l.value, l.plus, ...l.quick, l.confirm, l.cancel];
        const wrong = boxes.some(
          (a, i) =>
            a.x < 0 ||
            a.x + a.width > width ||
            a.y + a.height > l.height ||
            boxes.slice(i + 1).some((b) => overlap(a, b)),
        );
        if (wrong) expect.fail(`${count} quick numbers do not fit a ${width} px bar`);
      }
    }
  });

  for (const width of WIDTHS) {
    test(`six quick numbers keep clear of the rest of a ${width} px bar, wide enough to press`, () => {
      const l = costStepperLayout(width, ROW, 6);
      expect(l.quick).toHaveLength(6);
      const boxes = [l.minus, l.value, l.plus, ...l.quick, l.confirm, l.cancel];
      boxes.forEach((a, i) => {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.y + a.height).toBeLessThanOrEqual(l.height);
        expect(overlap(l.question, a)).toBe(false);
        boxes.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false));
      });
      l.quick.forEach((box) => expect(box.width).toBeGreaterThanOrEqual(MIN_COUNT_WIDTH));
    });
    test(`one row of controls clear of each other and Cancel on a ${width} px bar`, () => {
      const l = costStepperLayout(width, ROW);
      const boxes = [l.minus, l.value, l.plus, l.confirm, l.cancel];
      boxes.forEach((a, i) => {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.height).toBe(ROW - 8);
        boxes.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false));
      });
      boxes.forEach((b) => expect(overlap(l.question, b)).toBe(false));
      expect(l.height).toBeGreaterThanOrEqual(ROW);
    });
  }
});

describe("costStepperLayout height", () => {
  test("a phone stacks the question over one row of controls; a desktop keeps it beside them", () => {
    expect(costStepperLayout(375, ROW).height).toBe(ROW + QUESTION_ROW);
    expect(costStepperLayout(375, ROW).question.stacked).toBe(true);
    expect(costStepperLayout(1440, ROW).height).toBe(ROW);
    expect(costStepperLayout(1440, ROW).question.stacked).toBe(false);
  });
});

/**
 * The either/or branch bar (#1608): Titanium Exoskeleton's three branches on a phone were cut to "SPEND…", "REMOV…" and
 * "REMOV…", two of them alike again. A label that would not fit its share of the row moves every choice to a row of
 * its own grid under the question, as many columns as hold every label (two at least); short labels stay side by side, as they always were.
 */
describe("costBranchesLayout", () => {
  for (const width of WIDTHS) {
    for (const labels of [
      [80, 90],
      [150, 170, 170],
      [220, 230],
    ]) {
      test(`${labels.length} choices (${labels.join(", ")} px) on a ${width} px bar stay clear of Cancel and each other`, () => {
        const layout = costBranchesLayout(width, ROW, labels);
        expect(layout.options).toHaveLength(labels.length);
        layout.options.forEach((box, i) => {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height).toBeLessThanOrEqual(layout.height);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          expect(overlap(box, layout.cancel)).toBe(false);
          layout.options.slice(i + 1).forEach((other) => expect(overlap(box, other)).toBe(false));
        });
        if (layout.question.stacked) expect(layout.options[0]!.y).toBeGreaterThanOrEqual(QUESTION_ROW);
      });
    }
  }

  test("short labels on a desktop bar stay in one row beside the question", () => {
    const layout = costBranchesLayout(1440, ROW, [120, 180]);
    expect(layout.question.stacked).toBe(false);
    expect(layout.height).toBe(ROW);
    expect(new Set(layout.options.map((box) => box.y)).size).toBe(1);
  });

  test("on a phone, three branches and Cancel fill two rows of two under the question", () => {
    const layout = costBranchesLayout(390, ROW, [150, 160, 155]);
    expect(layout.question.stacked).toBe(true);
    expect(layout.height).toBe(QUESTION_ROW + 2 * ROW);
    expect(layout.options.every((box) => box.width >= 150 + BRANCH_LABEL_INSET)).toBe(true);
    expect(layout.cancel.y).toBe(layout.options[2]!.y);
  });

  test("a wider bar with labels that still miss one row takes three columns", () => {
    const layout = costBranchesLayout(1024, ROW, [200, 230, 220]);
    expect(layout.question.stacked).toBe(true);
    expect(layout.height).toBe(QUESTION_ROW + 2 * ROW);
    expect(layout.options.every((box) => box.width >= 230 + BRANCH_LABEL_INSET)).toBe(true);
    expect(layout.wrap).toBe(false);
  });

  test("labels that fit two columns stay on one line", () => {
    expect(costBranchesLayout(390, ROW, [120, 130, 125]).wrap).toBe(false);
    expect(costBranchesLayout(1440, ROW, [120, 180]).wrap).toBe(false);
  });

  test("a label too long even for two columns on an SE wraps instead of being cut (review of #1608)", () => {
    // "SPEND 3 RESOURCES OF ANY TYPE" beside "REMOVE CONFUSED" and "REMOVE STUNNED", at 375 px.
    const layout = costBranchesLayout(375, ROW, [250, 130, 125]);
    expect(layout.question.stacked).toBe(true);
    expect(layout.options.length).toBe(3);
    expect(layout.wrap).toBe(true);
  });

  test("a phone held sideways keeps the grid inside its short hand area: one row of four (review of #1608)", () => {
    // About 860 px wide with a 108 px hand area: two rows (134 px) would run under the action bar drawn below it.
    const labels = [250, 130, 125];
    expect(costBranchesLayout(860, ROW, labels).height).toBeGreaterThan(108);
    const layout = costBranchesLayout(860, ROW, labels, 108);
    expect(layout.height).toBeLessThanOrEqual(108);
    expect(new Set([...layout.options, layout.cancel].map((box) => box.y)).size).toBe(1);
    const right = Math.max(...[...layout.options, layout.cancel].map((box) => box.x + box.width));
    expect(right).toBeLessThanOrEqual(860);
  });

  test.each([1024, 1366])(
    "a %i px bar over a 184 px hand area keeps room for the hand row (review of #1608)",
    (width) => {
      // A 768-tall screen: the bar may take 184 less the hand row's 40 and the 12 px of margins.
      const layout = costBranchesLayout(width, ROW, [300, 260, 250], 184 - 40 - 12);
      expect(layout.height).toBeLessThanOrEqual(132);
      // Beside the question (1366: the labels fit one row), or in a grid of cells wide enough to read.
      if (layout.question.stacked) expect(layout.options.every((box) => box.width >= MIN_WRAP_CELL)).toBe(true);
    },
  );

  test.each([
    [320, 120],
    [360, 128],
    [375, 133],
  ])(
    "a %i px phone's grid stays inside its %i px hand area, the action bar's edge (review of #1608)",
    (width, area) => {
      const layout = costBranchesLayout(width, ROW, [250, 130, 125], area - 40 - 12, area);
      expect(layout.height).toBeLessThanOrEqual(area);
      for (const box of [...layout.options, layout.cancel]) {
        expect(box.y + box.height).toBeLessThanOrEqual(layout.height);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    },
  );

  test("a portrait phone keeps two columns, never cells too narrow to read, however short its hand area", () => {
    const layout = costBranchesLayout(375, ROW, [250, 130, 125], 40);
    expect(layout.options[0]!.width).toBeGreaterThanOrEqual(MIN_WRAP_CELL);
    expect(layout.cancel.y).toBeGreaterThan(layout.options[0]!.y);
  });
});
