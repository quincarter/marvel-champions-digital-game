import { test } from "@playwright/test";
import { changesForm, playsTheTop, swipeOverForms } from "../form-cards.js";

test("form cards are tiles on a phone, and one is changed to by finger", ({ page }) =>
  changesForm(page, "playmat", "finger"));

test("the top of the Invocation deck is played by finger", ({ page }) => playsTheTop(page, "playmat", "finger"));

test("a swipe that lifts over a form card opens nothing", ({ page }) => swipeOverForms(page, "playmat"));
