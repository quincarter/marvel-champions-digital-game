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
