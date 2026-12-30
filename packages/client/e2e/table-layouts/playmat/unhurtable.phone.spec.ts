import { expect, test } from "@playwright/test";
import { cardRect, cast, centre } from "../shared.js";
import { UNHURTABLE, unhurtableSaid } from "../unhurtable.js";
import { LAYOUT } from "./helpers.js";

test("a phone's narrow health bar keeps the shield, and Inspect says what it means", async ({ page }) => {
  expect(await unhurtableSaid(page, LAYOUT)).toEqual([]);
  const at = centre(await cardRect(page, (await cast(page)).villain));
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.getByText(UNHURTABLE).first()).toBeVisible();
});
