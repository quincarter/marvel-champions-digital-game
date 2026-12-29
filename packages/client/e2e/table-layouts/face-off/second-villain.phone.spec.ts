import { expect, test } from "@playwright/test";
import { focusRect } from "../../helpers.js";
import { attackSecond, twoVillains } from "../second-villain.js";
import { centre, finger } from "../shared.js";
import { keepLayout } from "./helpers.js";

test("a finger hits the second villain on a phone, where he has a tile", async ({ page }) => {
  test.setTimeout(150_000);
  const { second, errors } = await twoVillains(page, keepLayout);
  const { tap } = await finger(page);
  await attackSecond(page, second, async (key) => tap(centre((await focusRect(page, key))!)));
  expect(errors).toEqual([]);
});
