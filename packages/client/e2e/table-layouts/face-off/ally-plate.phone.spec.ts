import { test } from "@playwright/test";
import { swipeLeavesTheAllyClosed } from "../ally-plate.js";

test("a swipe that lifts over the ally's name opens no card", async ({ page }) => {
  test.setTimeout(150_000);
  await swipeLeavesTheAllyClosed(page, "face-off");
});
