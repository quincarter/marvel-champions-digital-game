import { test } from "@playwright/test";
import { payWithIdentity, ringStaysOnThePayer, swipeOntoTheRow } from "../pay-identity.js";
import { keepLayout } from "./helpers.js";

test("the hero's own resource pays from the row of cards that can pay, on a phone", ({ page }) =>
  payWithIdentity(page, keepLayout, true));

test("a swipe of the hand that lifts over the row picks nothing", ({ page }) => swipeOntoTheRow(page, keepLayout));

test("the ring stays on the card it paid with as Pay comes and goes", ({ page }) =>
  ringStaysOnThePayer(page, keepLayout));
