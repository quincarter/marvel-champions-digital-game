import { expect, it } from "vitest";
import { pictureTilePlan } from "./picture-tile.js";

it("plans a sliver of a tile, with nowhere to say anything, without a place it does not have", () => {
  const plates = [1, 4, 6].map((rank) => ({ words: "Hazard", rank }));
  for (const width of [2, 8, 14, 20, 30])
    for (const height of [2, 10, 20, 34]) {
      const rect = { x: 0, y: 0, width, height };
      const plan = pictureTilePlan({
        rect,
        stats: [],
        bar: false,
        hero: false,
        counters: 1,
        attachments: 0,
        plates,
        name: "Arc Reactor",
      });
      if (plan.morePlates) expect(plan.morePlates.rect).toBeTruthy();
    }
});

it("starts a low ally's health past its numbers, so neither lies over the other", () => {
  const plan = pictureTilePlan({
    rect: { x: 40, y: 500, width: 62, height: 30 },
    stats: [
      { label: "THW", value: "1" },
      { label: "ATK", value: "1" },
    ],
    bar: true,
    hero: false,
    counters: 0,
    attachments: 0,
    plates: [],
    name: "Black Cat",
  });
  const right = Math.max(...plan.stats.map((at) => at.x + at.width));
  expect(plan.stats.some((at) => at.y + at.height > plan.bar!.y)).toBe(true);
  expect(plan.bar!.x).toBeGreaterThanOrEqual(right);
  expect(plan.bar!.width).toBeGreaterThanOrEqual(18);
});
