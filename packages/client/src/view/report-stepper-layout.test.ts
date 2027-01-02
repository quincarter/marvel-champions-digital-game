import { expect, test } from "vitest";
import { hit } from "../tokens.js";
import { rectsOverlap } from "./layout.js";
import { reportStepperHeight, reportStepperLayout } from "./report-stepper-layout.js";

const laid = (width: number, height: number, count = 6) => reportStepperLayout({ x: 12, y: 100, width, height }, count);

test("nothing leaves the area or covers another control, at any size a sheet gives it", () => {
  for (let width = 260; width <= 900; width += 7)
    for (let height = hit.target; height <= 240; height += 3) {
      const { minus, plus, value, picks } = laid(width, height);
      const boxes = [minus, plus, value, ...picks.map(({ rect }) => rect)];
      const wrong = boxes.some(
        (a, i) =>
          a.x < 12 ||
          a.x + a.width > 12 + width + 0.01 ||
          a.y + a.height > 100 + height ||
          a.height < hit.target ||
          a.width < hit.target ||
          boxes.slice(i + 1).some((b) => rectsOverlap(a, b)),
      );
      if (wrong) expect.fail(`${width}x${height}`);
    }
});

test("the caption goes first, then the quick numbers join the row, all six on an iPhone SE held sideways", () => {
  expect(laid(600, 130).captionY).not.toBeNull();
  const short = laid(600, 100);
  expect([short.captionY, short.picks.length]).toEqual([null, 6]);
  const sideways = laid(619, 51);
  expect(sideways.picks.map(({ index, rect }) => [index, rect.y])).toEqual([0, 1, 2, 3, 4, 5].map((i) => [i, 100]));
});

test("a row too narrow for them all keeps some from the whole range, the largest among them", () => {
  expect(laid(336, 60).picks.map(({ index }) => index)).toEqual([1, 3, 5].slice(-laid(336, 60).picks.length));
});

test("the height a box asks for holds the caption and every quick number, and no less would", () => {
  for (const width of [220, 300, 351, 388, 600])
    for (const count of [1, 3, 6]) {
      const height = reportStepperHeight(width, count);
      const { captionY, picks } = laid(width, height, count);
      expect([width, count, captionY !== null, picks.length]).toEqual([width, count, true, count]);
      expect(Math.max(...picks.map(({ rect }) => rect.y + rect.height))).toBeCloseTo(100 + height);
    }
});
