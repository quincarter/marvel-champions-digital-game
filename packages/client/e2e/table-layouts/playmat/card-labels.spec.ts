import { expect, test } from "@playwright/test";
import { labelsOn } from "../card-labels.js";
import { LAYOUT } from "./helpers.js";

for (const on of [true, false])
  test(`labels ${on ? "on" : "off"}: the attached cards' names and the hero's form`, async ({ page }) => {
    const { names, form } = await labelsOn(page, LAYOUT, on);
    expect(names > 0, "names along the attached cards").toBe(on);
    expect(form, "the hero's form and aspect").toBe(on);
  });
