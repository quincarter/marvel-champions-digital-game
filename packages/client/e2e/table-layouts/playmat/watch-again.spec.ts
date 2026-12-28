/** Watch again on the villain phase's recap (#659). */
import { test } from "@playwright/test";
import { watchesAgain } from "../watch-again.js";
import { LAYOUT } from "./helpers.js";

// Watch again is offered only where the phase has motion to show.
test.use({ reducedMotion: "no-preference" });

test("the recap's Watch again plays the villain phase over and comes back", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await watchesAgain(page, LAYOUT, false);
});
