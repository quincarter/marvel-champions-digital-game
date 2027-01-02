/** The whole tutorial on an upright phone, where the lessons' targets sit behind tabs (#1753). */
import { test } from "@playwright/test";
import { playTheTutorial } from "../../tutorial-player.js";
import { keepLayoutIn } from "../layout-helpers.js";

test("plays all eleven lessons by following the guide", async ({ page }) => {
  test.setTimeout(300_000);
  await keepLayoutIn(page, "classic");
  await playTheTutorial(page);
});
