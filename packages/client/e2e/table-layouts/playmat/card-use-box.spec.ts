import { test } from "@playwright/test";
import {
  choosesANumberInTheBox,
  questionGoesWithTheLayout,
  usesACardByKeyboard,
  usesACardFromTheBox,
} from "../card-use-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

const layout = { keep: keepLayout, name: LAYOUT };

test("a card in play is used, read or left alone from the yellow box", ({ page }) =>
  usesACardFromTheBox(page, layout, "mouse"));
test("a card in play is used with the keys", ({ page }) => usesACardByKeyboard(page, layout));
test("a number of counters is chosen in the yellow box", ({ page }) => choosesANumberInTheBox(page, layout, "mouse"));
test("a question about a card goes as another layout lands", ({ page }) => questionGoesWithTheLayout(page, layout));
