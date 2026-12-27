import { test } from "@playwright/test";
import { swipePicksNothing } from "../scroll-press.js";
import { LAYOUT } from "./helpers.js";

/** The rows of cards on the two mats that scroll (#659): a swipe, or stopping one that glides, picks no card. */
for (const touch of [true, false])
  test.describe(touch ? "by touch" : "by mouse", () => {
    test.use({ hasTouch: touch });
    test("swiping or stopping your row of cards picks none", ({ page }) =>
      swipePicksNothing(page, LAYOUT, "playArea", touch, "standard"));
  });
