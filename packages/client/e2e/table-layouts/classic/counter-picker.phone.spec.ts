import { test } from "@playwright/test";
import { pickTwentyOne, swipePicksNoNumber } from "../counter-picker.js";

const LAYOUT = "classic";

test("of 30 counters, a quick number and + reach 21 on a phone", ({ page }) => pickTwentyOne(page, true, LAYOUT));

test("a swipe of the cards that lifts on a quick number picks nothing", ({ page }) => swipePicksNoNumber(page, LAYOUT));
