import { test } from "@playwright/test";
import { gazeInPlay, swipeOverGaze } from "../counted-cards.js";

test("a card that counts toward something is a tile with its count on a phone", ({ page }) =>
  gazeInPlay(page, "face-off", "finger"));

test("a swipe that lifts over it opens nothing", ({ page }) => swipeOverGaze(page, "face-off"));
