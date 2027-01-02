import { test } from "@playwright/test";
import { playTheTutorial } from "./tutorial-player.js";

// Spanish is checked by `tutorial-text.test.ts`: this player finds the buttons by their English words.
test("plays all eleven lessons by following the guide", async ({ page }) => {
  test.setTimeout(300_000);
  await playTheTutorial(page);
});
