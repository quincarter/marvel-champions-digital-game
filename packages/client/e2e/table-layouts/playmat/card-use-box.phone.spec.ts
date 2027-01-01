import { test } from "@playwright/test";
import { choosesANumberInTheBox, swipesOntoTheBox, usesACardFromTheBox } from "../card-use-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

const layout = { keep: keepLayout, name: LAYOUT };

test("a card in play is used, read or left alone from the yellow box", ({ page }) =>
  usesACardFromTheBox(page, layout, "finger"));
test("a swipe that lifts over the yellow box presses nothing", ({ page }) => swipesOntoTheBox(page, layout));
test("a number of counters is chosen in the yellow box", ({ page }) => choosesANumberInTheBox(page, layout, "finger"));
