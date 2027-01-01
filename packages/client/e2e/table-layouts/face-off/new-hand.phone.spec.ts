import { test } from "@playwright/test";
import { newHandWaitsForContinue, swipeFromNewHandFiresNothing } from "../new-hand.js";

test("a new hand waits for Continue, a kept one does not", async ({ page }) => {
  test.setTimeout(180_000);
  await newHandWaitsForContinue(page, "face-off", true);
});

test("a swipe from the new hand that lifts over Continue fires nothing", async ({ page }) => {
  test.setTimeout(180_000);
  await swipeFromNewHandFiresNothing(page, "face-off");
});
