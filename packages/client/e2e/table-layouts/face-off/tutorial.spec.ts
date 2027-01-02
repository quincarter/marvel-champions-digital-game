/** The whole tutorial on this table (#1753). */
import { test } from "@playwright/test";
import { playTheTutorial } from "../../tutorial-player.js";
import { keepLayout } from "./helpers.js";

test("plays all eleven lessons by following the guide", async ({ page }) => {
  test.setTimeout(300_000);
  await keepLayout(page);
  await playTheTutorial(page);
});
