import { test } from "@playwright/test";
import { deskPlace } from "../places.js";

test("the place lies by the scheme as a picture strip, read by mouse and by pad", async ({ page }) => {
  test.setTimeout(180_000);
  await deskPlace(page, "face-off");
});
