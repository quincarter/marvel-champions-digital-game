/** The game log opened in the middle of a villain phase, on a phone. */
import { test } from "@playwright/test";
import { logFillsPhoneInPhase } from "../table-log.js";
import { LAYOUT } from "./helpers.js";

test("the log takes the whole phone during a villain phase, upright and on its side", async ({ page }) => {
  test.setTimeout(120_000);
  await logFillsPhoneInPhase(page, LAYOUT);
});
