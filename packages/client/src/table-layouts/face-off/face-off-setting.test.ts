import { expect, it } from "vitest";
import type Phaser from "phaser";
import type { BoardLayout } from "../../view/layout.js";
import { SETTING_MS, setFaceOffField } from "./face-off-setting.js";

const box = (x: number, width: number) => ({ x, y: 40, width, height: 860 });
const layout = {
  viewport: { x: 0, y: 0, width: 1400, height: 900 },
  sides: {
    hero: { rect: box(0, 300), info: box(0, 200), lean: { edge: "right", by: 50 } },
    villain: { rect: box(700, 300), info: box(800, 200), lean: { edge: "left", by: 50 } },
  },
} as unknown as BoardLayout;

/** The foot of the dark still between the two colors, at each time asked for. */
function setting(ground: readonly unknown[] = [{}]) {
  let corners: number[] = [];
  const pen: Record<string, unknown> = { active: true };
  for (const name of ["fillStyle", "beginPath", "closePath", "fillPath"]) pen[name] = () => pen;
  pen.clear = () => ((corners = []), pen);
  pen.moveTo = pen.lineTo = (x: number) => (corners.push(x), pen);
  const scene = {
    add: { graphics: () => pen },
    children: { moveAbove: () => {}, moveBelow: () => {} },
  } as unknown as Phaser.Scene;
  const { durationMs, pose } = setFaceOffField(scene, layout, ground as Phaser.GameObjects.GameObject[]);
  return { durationMs, dark: (ms: number) => (pose(ms), corners.length ? [corners[3]!, corners[2]!] : null) };
}

it("starts with the whole table dark, closes on where the two sides meet, and leaves nothing over the field", () => {
  const { durationMs, dark } = setting();
  expect(durationMs).toBe(SETTING_MS);
  const [left, right] = dark(0)!;
  expect(left).toBeLessThanOrEqual(0);
  expect(right).toBeGreaterThanOrEqual(1000);
  const [nearLeft, nearRight] = dark(SETTING_MS - 20)!;
  expect(nearLeft).toBeCloseTo(500, -1);
  expect(nearRight).toBeCloseTo(500, -1);
  expect(dark(SETTING_MS)).toBeNull();
  expect(dark(SETTING_MS + 500)).toBeNull();
});

it("is simply there on a table with no ground of its own", () => {
  expect(setting([]).durationMs).toBe(0);
});
