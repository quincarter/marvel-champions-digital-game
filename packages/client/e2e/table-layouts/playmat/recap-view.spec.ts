/** The villain phase recap's Grid | List switch on a desktop (#659). */
import { test } from "@playwright/test";
import { readsAndScrollsByPad, switchesByPad, switchesByPress } from "../recap-view.js";
import { LAYOUT } from "./helpers.js";

test("the recap switches between grid and list by mouse, and remembers it", async ({ page }) => {
  test.setTimeout(240_000);
  await switchesByPress(page, LAYOUT, false);
});

test("the recap switches between grid and list by pad alone", async ({ page }) => {
  test.setTimeout(180_000);
  await switchesByPad(page, LAYOUT);
});

test("by pad alone, the stick scrolls the grid and a boost card opens from its line", async ({ page }) => {
  test.setTimeout(180_000);
  await readsAndScrollsByPad(page, LAYOUT);
});
