import { expect, test } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";
import { seedPastGames } from "./past-games-seed.js";
import { shotAtSizes } from "./shot-sizes.js";

/** The Remove games… sheet in Spanish (#1159): the screenshots' Spanish case. Runs only with `SHOT_DIR` set. */

const SHOTS = process.env.SHOT_DIR ?? "";
const panel = '#mc-outlet [data-scene="PastGames"]';

test.use({ locale: "es-ES" });

test("the Remove games… sheet reads in Spanish", async ({ page }, info) => {
  test.skip(!SHOTS || info.project.name !== "desktop", "screenshots only");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await seedPastGames(page);
  await openApp(page, "screen=past-games&unlock=all", { landing: "PastGames" });
  await shotAtSizes(page, SHOTS, "past-games-remove-many-es", {
    prepare: async () => {
      await page.goto("/?screen=past-games&unlock=all");
      await page.locator(`${panel} [data-stop="remove-open"]`).click();
      await page.locator(`${panel} [data-stop="remove:platform:windows"]`).click();
      await expect(page.locator(`${panel} [data-stop="remove:confirm"]`)).toBeVisible();
    },
  });
  expect(errors).toEqual([]);
});
