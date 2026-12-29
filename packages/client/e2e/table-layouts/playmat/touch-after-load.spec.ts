import { expect, test } from "@playwright/test";
import { isPhonePage } from "../../helpers.js";
import { hoverShown } from "../shared.js";
import { takesTouchLate } from "../touch-after-load.js";
import { LAYOUT } from "./helpers.js";

test("a page switched to a phone view takes taps and holds without a refresh", async ({ page }) => {
  test.skip(isPhonePage(page), "the phone project's page has touch from the start");
  await takesTouchLate(page, (held) => expect.poll(() => hoverShown(page)).toBe(held), LAYOUT);
});
