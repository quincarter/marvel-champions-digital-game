import { test } from "@playwright/test";
import { payWithIdentity, ringStaysOnThePayer, swipeOntoTheRow, shortRowBringsTheRest } from "../pay-identity.js";
import { keepLayout } from "./helpers.js";

test("the hero's own resource pays from the row of cards that can pay, on a phone", ({ page }) =>
  payWithIdentity(page, keepLayout, true));

test("a swipe of the hand that lifts over the row picks nothing", ({ page }) => swipeOntoTheRow(page, keepLayout));

test("the ring stays on the card it paid with as Pay comes and goes", ({ page }) =>
  ringStaysOnThePayer(page, keepLayout));

test("a row too short for every payer keeps the hero and brings the rest, on a 300 px wide phone", async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 640 });
  await shortRowBringsTheRest(page, keepLayout, true);
});
