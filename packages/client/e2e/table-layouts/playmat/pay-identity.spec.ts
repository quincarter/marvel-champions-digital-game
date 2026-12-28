import { test } from "@playwright/test";
import { payWithIdentity, xCostKeepsTheHero } from "../pay-identity.js";
import { keepLayout } from "./helpers.js";

test("the hero's own resource pays from the row of cards that can pay, on a desktop", ({ page }) =>
  payWithIdentity(page, keepLayout, false));

test("an X cost's box holds the hero, on a small desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await xCostKeepsTheHero(page, keepLayout, false);
});
