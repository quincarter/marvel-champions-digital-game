import { test } from "@playwright/test";
import { mulliganByPress, swipeAnswersNothing } from "../opening-hand.js";

/** The mulligan on a phone over the two sides (#659): by touch, and a swipe that lifts over a button does nothing. */

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`the yellow box is answered by touch at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(size);
    await mulliganByPress(page, "face-off", true);
  });

test("a swipe that lifts over the box answers nothing", async ({ page }) => {
  test.setTimeout(150_000);
  await swipeAnswersNothing(page, "face-off");
});
