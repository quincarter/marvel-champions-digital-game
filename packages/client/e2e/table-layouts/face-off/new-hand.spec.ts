import { test } from "@playwright/test";
import { newHandWaitsForContinue } from "../new-hand.js";

test("a new hand waits for Continue, a kept one does not", async ({ page }) => {
  test.setTimeout(180_000);
  await newHandWaitsForContinue(page, "face-off", false);
});
