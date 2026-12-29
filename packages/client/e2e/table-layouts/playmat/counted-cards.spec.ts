import { test } from "@playwright/test";
import { gazeInPlay } from "../counted-cards.js";

for (const how of ["mouse", "pad"] as const)
  test(`a card that counts toward something lies in your play area with its count, opened by ${how}`, ({ page }) =>
    gazeInPlay(page, "playmat", how));
