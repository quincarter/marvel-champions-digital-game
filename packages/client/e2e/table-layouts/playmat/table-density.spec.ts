import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { densityChangesTheTable, pickDensity } from "../table-density.js";
import { LAYOUT, openGame } from "./helpers.js";
import { click, interruptOpen, manualPhase, rect, toStart } from "./villain-helpers.js";

test("Table density changes a tablet's table between whole cards and pictures", async ({ page }) =>
  densityChangesTheTable(page, LAYOUT));

test("Table density changed in a villain phase moves the phase with the table", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1180, height: 820 });
  await manualPhase(page);
  await openGame(page);
  await toStart(page);
  const beside = (await rect(page, "panelRect"))!;
  await pickDensity(page, "tablet");
  await waitFor(async () => ((await rect(page, "panelRect"))!.width === 1180 ? true : null), "along the foot");
  await settle(page);
  const hand = (await zoneRect(page, "hand"))!;
  expect(hand.y + hand.height).toBeLessThanOrEqual((await rect(page, "panelRect"))!.y + 1);
  await pickDensity(page, "desktop");
  await waitFor(
    async () => ((await rect(page, "panelRect"))!.width === beside.width ? true : null),
    "beside the table",
  );
  await settle(page);
  await click(page, "startRect");
  await interruptOpen(page);
  expect(errors).toEqual([]);
});
