import { test } from "@playwright/test";
import { changesForm, playsTheTop } from "../form-cards.js";

for (const how of ["mouse", "pad"] as const) {
  test(`form cards stand at the hero, and one is changed to by ${how}`, ({ page }) =>
    changesForm(page, "face-off", how));

  test(`the top of the Invocation deck is played by ${how}`, ({ page }) => playsTheTop(page, "face-off", how));
}
