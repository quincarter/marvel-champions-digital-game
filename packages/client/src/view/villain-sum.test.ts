import { expect, test } from "vitest";
import { sumColumn, sumLayout } from "./villain-sum.js";

const VALUES = [9, 9, 9, 9];
const LABELS = [24, 34, 24, 48];

test("an upright phone's dock names each number under its box, inside the panel's words", () => {
  const rect = { x: 60, y: 500, width: 307, height: 38 };
  const { labels, boxes, ops, height } = sumLayout(rect, VALUES, LABELS)!;
  expect(labels).toBe("under");
  expect(ops).toHaveLength(3);
  expect(height).toBeLessThanOrEqual(rect.height);
  boxes.slice(1).forEach((box, i) => {
    expect(ops[i]!.x).toBeGreaterThan(boxes[i]!.x + boxes[i]!.width);
    expect(ops[i]!.x).toBeLessThan(box.x);
  });
  expect(boxes.at(-1)!.x + boxes.at(-1)!.width).toBeLessThanOrEqual(rect.x + rect.width);
});

test("a low dock's one line names each number beside its box", () => {
  const { labels, height } = sumLayout({ x: 60, y: 320, width: 310, height: 19 }, VALUES, LABELS)!;
  expect(labels).toBe("beside");
  expect(height).toBeLessThanOrEqual(19);
});

test("where neither fits the sum is left to its words", () => {
  expect(sumLayout({ x: 0, y: 0, width: 150, height: 38 }, VALUES, LABELS)).toBeNull();
  expect(sumLayout({ x: 0, y: 0, width: 307, height: 12 }, VALUES, LABELS)).toBeNull();
});

test("the side panel adds it up in a column, the result under a line", () => {
  const rect = { x: 900, y: 300, width: 200, height: 130 };
  const { boxes, rule, height } = sumColumn(rect, VALUES, LABELS)!;
  expect(height).toBeLessThanOrEqual(rect.height);
  expect(rule!.y).toBeGreaterThan(boxes[2]!.y + boxes[2]!.height);
  expect(rule!.y).toBeLessThan(boxes[3]!.y);
  expect(sumColumn({ ...rect, height: 80 }, VALUES, LABELS)).toBeNull();
});
