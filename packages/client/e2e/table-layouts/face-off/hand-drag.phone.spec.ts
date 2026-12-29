import { test } from "@playwright/test";
import { pressesStay, pullsATurn } from "../hand-drag.js";

/** A card pulled out of the hand with a finger on a phone, on this layout (issue #1800). */

for (const size of [
  { width: 375, height: 667 },
  { width: 860, height: 412 },
])
  test(`a turn is played by hand at ${size.width}x${size.height}`, async ({ page }) =>
    pullsATurn(page, "face-off", size, true));

test("a tap, a hold and a swipe do what they did", async ({ page }) =>
  pressesStay(page, "face-off", { width: 375, height: 667 }, false));
