import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors } from "../../helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { missionTileTest } from "../mission-tile.js";
import { centre, fannedOut } from "../shared.js";
import { keepLayout } from "./helpers.js";

missionTileTest(keepLayout, "tap");

test("the heading over a mission with no side scheme beside it opens and shuts its row", async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=mission", { landing: "Board" });
  await settle(page);
  for (const open of ["schemes", null]) {
    const { x, y } = centre((await focusRect(page, "strip:group:schemes"))!);
    await page.touchscreen.tap(x, y);
    await fannedOut(page, open);
    await settle(page);
  }
  expect(errors).toEqual([]);
});
