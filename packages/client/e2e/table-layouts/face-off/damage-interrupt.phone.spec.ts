/** What the step panel says of an interrupt that prevents damage, on a phone (#394). */
import { test } from "@playwright/test";
import { saysWhatBackflipPrevents } from "../damage-interrupt.js";
import { LAYOUT } from "./helpers.js";

// The smallest phone the game is made for.
test.use({ viewport: { width: 375, height: 667 } });

for (const language of ["en", "es"] as const)
  test(`the step panel says what Backflip prevents and what each press comes to: ${language}`, async ({ page }) => {
    test.setTimeout(120_000);
    await saysWhatBackflipPrevents(page, LAYOUT, language, true);
  });
