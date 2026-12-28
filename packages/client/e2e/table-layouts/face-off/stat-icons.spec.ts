/** The side panels say their stats in the icon set, a changed one with its new number (#659). */
import { expect, test } from "@playwright/test";
import { settle } from "../../helpers.js";
import { icons, stageStats } from "../stat-icons.js";
import { openPicked } from "./helpers.js";

test("the villain's changed ATK stands in its burst on the side panel", async ({ page }) => {
  test.setTimeout(150_000);
  await openPicked(page);
  await stageStats(page, ["01088"], () => settle(page));
  // Rhino prints ATK 2, and has +2.
  await expect
    .poll(
      async () => {
        const all = await icons(page);
        const number = all.find((icon) => icon.name === "number/4");
        return all.some(
          (icon) => icon.name === "burst/ATK" && number && Math.hypot(icon.x - number.x, icon.y - number.y) < 2,
        );
      },
      { timeout: 20_000 },
    )
    .toBe(true);
});
