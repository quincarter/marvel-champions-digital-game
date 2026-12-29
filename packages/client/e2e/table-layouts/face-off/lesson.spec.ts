import { expect, test } from "@playwright/test";
import { trackPageErrors } from "../../helpers.js";
import { heroRing, openStormStep } from "../../lesson-helpers.js";
import { keepLayout, rectOf } from "./helpers.js";

/** A lesson about your hero rings the hero's side as it is drawn, with large cards (#659). */
test("a lesson rings the hero's side on an upright tablet", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 820, height: 1180 });
  await keepLayout(page);
  await openStormStep(page);
  expect(await heroRing(page)).toEqual(await rectOf(page, "me"));
  expect(errors).toEqual([]);
});
