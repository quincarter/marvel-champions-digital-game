import { test } from "@playwright/test";
import { mulliganByPad, mulliganByPress } from "../opening-hand.js";

/** The mulligan's box over the mats (#659), by mouse and by controller. */

test("the yellow box is answered by mouse, with the guide and the setup log at hand", async ({ page }) => {
  test.setTimeout(150_000);
  await mulliganByPress(page, "playmat", false);
});

test("the yellow box is answered by controller", async ({ page }) => {
  test.setTimeout(150_000);
  // Upright, the mats hold the hand in two rows.
  await page.setViewportSize({ width: 820, height: 1180 });
  await mulliganByPad(page, "playmat");
});
