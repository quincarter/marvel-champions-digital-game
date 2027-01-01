import { test } from "@playwright/test";
import { changesForm, looksThroughTheDeck, playsTheTop, swipeOverForms } from "../form-cards.js";

test("form cards are tiles on a phone, and one is changed to by finger", ({ page }) =>
  changesForm(page, "face-off", "finger"));

test("the top of the Invocation deck is played by finger", ({ page }) => playsTheTop(page, "face-off", "finger"));

test("the Sense deck is looked through by finger", ({ page }) => looksThroughTheDeck(page, "face-off", "finger"));

test("a swipe that lifts over a form card opens nothing", ({ page }) => swipeOverForms(page, "face-off"));
