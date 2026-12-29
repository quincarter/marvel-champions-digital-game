import { test } from "@playwright/test";
import { phonePlace } from "../places.js";

test("on a phone the place is a picture strip by the scheme, and a finger reads it", async ({ page }) => {
  test.setTimeout(180_000);
  await phonePlace(page, "face-off");
});
