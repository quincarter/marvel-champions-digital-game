/** The game log opened in the middle of a villain phase, on screens that are not a phone. */
import { test } from "@playwright/test";
import { logBesideShortTable, noSeatViewUnderLog } from "../table-log.js";
import { LAYOUT } from "./helpers.js";

test("a short table stands the log beside itself during a villain phase", async ({ page }) => {
  test.setTimeout(120_000);
  await logBesideShortTable(page, LAYOUT);
});

test("a seat's View key does nothing under a log that has the whole screen", async ({ page }) => {
  test.setTimeout(120_000);
  await noSeatViewUnderLog(page, LAYOUT);
});
