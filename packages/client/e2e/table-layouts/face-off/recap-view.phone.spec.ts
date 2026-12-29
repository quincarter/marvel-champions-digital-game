/** The villain phase recap's Grid | List switch on a phone (#659). */
import { test } from "@playwright/test";
import { switchesByPad, switchesByPress } from "../recap-view.js";
import { LAYOUT } from "./helpers.js";

test.use({ viewport: { width: 375, height: 667 } });

test("the recap switches between grid and list by finger, and remembers it", async ({ page }) => {
  test.setTimeout(240_000);
  await switchesByPress(page, LAYOUT, true);
});

test("a phone's recap switches between grid and list by pad alone", async ({ page }) => {
  test.setTimeout(180_000);
  await switchesByPad(page, LAYOUT);
});
