import { test } from "@playwright/test";
import { payWithIdentity } from "../pay-identity.js";
import { keepLayout } from "./helpers.js";

test("the hero's own resource pays from the row of cards that can pay, on a phone", ({ page }) =>
  payWithIdentity(page, keepLayout, true));
