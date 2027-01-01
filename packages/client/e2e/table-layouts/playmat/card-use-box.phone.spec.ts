import { test } from "@playwright/test";
import { choosesANumberInTheBox, usesACardFromTheBox } from "../card-use-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

const layout = { keep: keepLayout, name: LAYOUT };

test("a card in play is used, read or left alone from the yellow box", ({ page }) =>
  usesACardFromTheBox(page, layout, "finger"));
test("a number of counters is chosen in the yellow box", ({ page }) => choosesANumberInTheBox(page, layout, "finger"));
