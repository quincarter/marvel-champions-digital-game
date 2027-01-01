import { test } from "@playwright/test";
import { changesForm, looksThroughTheDeck, playsTheTop, reachesLaborsOut } from "../form-cards.js";

test("the pad reaches a Labor in the victory display at the hero, and one on the villain there", ({ page }) =>
  reachesLaborsOut(page, "playmat"));

for (const how of ["mouse", "pad"] as const) {
  test(`form cards stand at the hero, and one is changed to by ${how}`, ({ page }) =>
    changesForm(page, "playmat", how));

  test(`the top of the Invocation deck is played by ${how}`, ({ page }) => playsTheTop(page, "playmat", how));

  test(`the Sense deck is looked through by ${how}`, ({ page }) => looksThroughTheDeck(page, "playmat", how));
}
