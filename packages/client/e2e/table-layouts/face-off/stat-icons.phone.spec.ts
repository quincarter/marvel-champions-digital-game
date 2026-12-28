/** On a small phone every card of a packed hand still says what it is worth to spend (#659). */
import { test } from "@playwright/test";
import { settle } from "../../helpers.js";
import { expectTilesInSight, FULL_HAND, stageStats } from "../stat-icons.js";
import { closeTableView, openPicked } from "./helpers.js";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`fourteen cards show their resources at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(size);
    await openPicked(page);
    await closeTableView(page);
    const hand = await stageStats(page, FULL_HAND, () => settle(page));
    await settle(page);
    await expectTilesInSight(page, hand);
  });
