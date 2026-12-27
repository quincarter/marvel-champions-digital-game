import { test } from "@playwright/test";
import { swipePicksNothing } from "../scroll-press.js";
import { LAYOUT } from "./helpers.js";

test.use({ hasTouch: true });

for (const touch of [true, false])
  for (const zone of ["playArea", "threat"])
    test(`a ${touch ? "finger" : "mouse"} that swipes the ${zone} row, or stops it, picks no card`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      await swipePicksNothing(page, LAYOUT, zone, touch);
    });
