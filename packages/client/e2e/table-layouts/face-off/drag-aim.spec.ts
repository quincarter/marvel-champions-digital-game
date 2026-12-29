import { test } from "@playwright/test";
import { dragsATurn, dragsOntoEveryEnemy, mouseDragsNothingWhenOff, phoneDragsWhenAsked } from "../drag-aim.js";

/** Dragging a hero or an ally to attack and thwart on this layout (issue #1341). */

for (const [name, size, touch] of [
  ["a mouse", { width: 1440, height: 900 }, false],
  ["a finger on a tablet", { width: 1024, height: 768 }, true],
  ["a finger on a tablet held upright", { width: 768, height: 1024 }, true],
] as const)
  test.describe(name, () => {
    test.use({ hasTouch: touch });
    test("a turn is dragged", async ({ page }) => dragsATurn(page, "face-off", size, touch));
  });

test.describe("a phone", () => {
  test.use({ hasTouch: true });
  test("drags nothing by itself", async ({ page }) => phoneDragsWhenAsked(page, "face-off", false));
  test("drags once it is turned on", async ({ page }) => phoneDragsWhenAsked(page, "face-off", true));
});

test("turned off in Settings, nothing is dragged", async ({ page }) => mouseDragsNothingWhenOff(page, "face-off"));

for (const [width, height] of [
  [1440, 900],
  [2560, 1080],
] as const)
  test(`every enemy is one to drop on at ${width}x${height}`, async ({ page }) =>
    dragsOntoEveryEnemy(page, "face-off", { width, height }));
