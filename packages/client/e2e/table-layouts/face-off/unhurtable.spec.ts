import { expect, test } from "@playwright/test";
import { unhurtableSaid } from "../unhurtable.js";
import { LAYOUT } from "./helpers.js";

test("Can't be hurt stands in the villain's health bar, and nowhere on his picture", async ({ page }) => {
  expect(await unhurtableSaid(page, LAYOUT)).toEqual([true]);
});
