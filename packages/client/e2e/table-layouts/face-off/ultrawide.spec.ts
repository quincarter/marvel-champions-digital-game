import { expect } from "@playwright/test";
import { rectOf } from "../layout-helpers.js";
import { ultrawideTable } from "../ultrawide.js";

ultrawideTable("face-off", async (page, others) => {
  // They stand at the villain's end, and the piles beside them are as tall as their row makes them.
  const [enemies, piles] = [await rectOf(page, "enemies"), await rectOf(page, "encounter")];
  expect(others[0]!.x).toBeGreaterThan(enemies.x + enemies.width / 3);
  expect(piles.width).toBeGreaterThan(84);
});
