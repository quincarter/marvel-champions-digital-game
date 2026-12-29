import { expect, test } from "@playwright/test";
import { labelsOn } from "../card-labels.js";
import { LAYOUT } from "./helpers.js";

for (const on of [true, false])
  test(`labels ${on ? "on" : "off"}: the form on the hero's side`, async ({ page }) => {
    expect((await labelsOn(page, LAYOUT, on)).form).toBe(on);
  });
