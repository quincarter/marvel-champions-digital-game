import { expect, test } from "@playwright/test";
import { trackPageErrors, zoneRect } from "./helpers.js";
import { heroRing, openStormStep } from "./lesson-helpers.js";

/** With large cards the table is longer than the screen: a lesson's ring is on the hero, and stops at the hand (#659). */
test("a lesson's ring follows large cards and stays off the hand", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the guide stands beside the table on a wide screen");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStormStep(page);
  const [ring, hero, hand] = [(await heroRing(page))!, (await zoneRect(page, "me"))!, (await zoneRect(page, "hand"))!];
  expect(hero.y + hero.height).toBeGreaterThan(hand.y);
  expect(ring).toMatchObject({ x: hero.x, y: hero.y, width: hero.width });
  expect(ring.y + ring.height).toBeLessThanOrEqual(hand.y);
  expect(errors).toEqual([]);
});
