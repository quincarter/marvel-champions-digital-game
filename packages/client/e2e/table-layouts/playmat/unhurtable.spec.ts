import { expect, test } from "@playwright/test";
import { unhurtableRise, unhurtableSaid } from "../unhurtable.js";
import { LAYOUT } from "./helpers.js";

test("Can't be hurt stands in the villain's health bar, and nowhere on his picture", async ({ page }) => {
  expect(await unhurtableSaid(page, LAYOUT)).toEqual([true]);
});

test("the Villain's labels setting has it over his card", async ({ page }) => {
  expect(await unhurtableRise(page, LAYOUT, "above")).toBeGreaterThan(120);
});

test("the Villain's labels setting has it under his card", async ({ page }) => {
  expect(await unhurtableRise(page, LAYOUT, "below")).toBeLessThan(0);
});
