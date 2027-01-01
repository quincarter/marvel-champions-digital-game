import { test } from "@playwright/test";
import {
  choosesANumberInTheBox,
  usesACardByKeyboard,
  usesACardFromTheBox,
  usesACardFromTheSheet,
} from "../card-use-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

const layout = { keep: keepLayout, name: LAYOUT };

test("a card in play is used, read or left alone from the yellow box", ({ page }) =>
  usesACardFromTheBox(page, layout, "mouse"));
test("a card in play is used with the keys", ({ page }) => usesACardByKeyboard(page, layout));
test("a number of counters is chosen in the yellow box", ({ page }) => choosesANumberInTheBox(page, layout, "mouse"));
test("a card pressed on the sheet of all your cards asks on the table", ({ page }) =>
  usesACardFromTheSheet(page, layout));
