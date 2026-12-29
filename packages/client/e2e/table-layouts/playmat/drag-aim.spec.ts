import { test } from "@playwright/test";
import { dragEndsWithTheLayout, dragsATurn, dragsAcrossATallTable, phoneDragsNothing } from "../drag-aim.js";

/** Dragging a hero or an ally to attack and thwart on this layout (issue #1341). */

for (const [name, size, touch] of [
  ["a mouse", { width: 1440, height: 900 }, false],
  ["a finger on a tablet", { width: 1024, height: 768 }, true],
  ["a finger on a tablet held upright", { width: 768, height: 1024 }, true],
] as const)
  test.describe(name, () => {
    test.use({ hasTouch: touch });
    test("a turn is dragged", async ({ page }) => dragsATurn(page, "playmat", size, touch));
  });

test("large cards, with neither row wholly in view", async ({ page }) => dragsAcrossATallTable(page, "playmat"));

test("a change of layout lets go of the arrow", async ({ page }) => dragEndsWithTheLayout(page, "playmat"));

test.describe("a phone", () => {
  test.use({ hasTouch: true });
  test("drags nothing", async ({ page }) => phoneDragsNothing(page, "playmat"));
});
