import { expect, test } from "@playwright/test";
import { waitForScene } from "../../wave6-helpers-a.js";
import { lose, outcomes } from "../lost-issue.js";

test("the Classic table still goes to Game over, with the loss not yet logged", async ({ page }) => {
  test.setTimeout(120_000);
  await lose(page, "classic");
  await waitForScene(page, "GameOver", 40_000);
  expect(await outcomes(page)).not.toContain("lost");
});
