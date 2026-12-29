import { test } from "@playwright/test";
import { pullEndsWithTheLayout, pullsATurn } from "../hand-drag.js";

/** A card pulled out of the hand on this layout (issue #1800). */

for (const [name, size, touch] of [
  ["a mouse", { width: 1440, height: 900 }, false],
  ["a mouse on an ultrawide", { width: 2560, height: 1080 }, false],
  ["a finger on a tablet", { width: 1024, height: 768 }, true],
] as const)
  test.describe(name, () => {
    test.use({ hasTouch: touch });
    test("a turn is played by hand", async ({ page }) => pullsATurn(page, "face-off", size, touch));
  });

test("a change of layout puts the card back", async ({ page }) => pullEndsWithTheLayout(page, "face-off", "classic"));
