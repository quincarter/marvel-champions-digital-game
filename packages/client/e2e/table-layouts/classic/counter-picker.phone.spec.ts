import { test } from "@playwright/test";
import { pickTwentyOne } from "../counter-picker.js";

const LAYOUT = "classic";

test("of 30 counters, a quick number and + reach 21 on a phone", ({ page }) => pickTwentyOne(page, true, LAYOUT));
