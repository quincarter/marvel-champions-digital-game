import { test } from "@playwright/test";
import {
  dragEndsWithTheLayout,
  dragsATurn,
  dragsOntoEveryEnemy,
  dragsUpgradesAndSupports,
  swipeAlongUpgradesUsesNothing,
  dragsAcrossATallTable,
  mouseDragsNothingWhenOff,
  phoneDragsWhenAsked,
  swipeScrollsTheTable,
} from "../drag-aim.js";
import { keepDrag } from "../layout-helpers.js";

/** Dragging a hero or an ally to attack and thwart on this layout (issue #1341). */

for (const [name, size, touch] of [
  ["a mouse", { width: 1440, height: 900 }, false],
  ["a finger on a tablet", { width: 1024, height: 768 }, true],
  ["a finger on a tablet held upright", { width: 768, height: 1024 }, true],
] as const)
  test.describe(name, () => {
    test.use({ hasTouch: touch });
    test("a turn is dragged", async ({ page }) => dragsATurn(page, "playmat", size, touch));
  });

test("large cards, with neither row wholly in view", async ({ page }) => dragsAcrossATallTable(page, "playmat"));

test("a change of layout lets go of the arrow", async ({ page }) => dragEndsWithTheLayout(page, "playmat"));

test.describe("a phone", () => {
  test.use({ hasTouch: true });
  test("drags nothing by itself", async ({ page }) => phoneDragsWhenAsked(page, "playmat", false));
  test("drags once it is turned on", async ({ page }) => phoneDragsWhenAsked(page, "playmat", true));
});

test("turned off in Settings, nothing is dragged", async ({ page }) => mouseDragsNothingWhenOff(page, "playmat"));

for (const [width, height] of [
  [1440, 900],
  [2560, 1080],
] as const)
  test(`every enemy is one to drop on at ${width}x${height}`, async ({ page }) =>
    dragsOntoEveryEnemy(page, "playmat", { width, height }));

test.describe("a finger on a table that scrolls", () => {
  test.use({ hasTouch: true });
  test("a swipe from an ally scrolls it and nothing else", async ({ page }) => swipeScrollsTheTable(page, "playmat"));
});

for (const [name, size, touch] of [
  ["a mouse", { width: 1440, height: 900 }, false],
  ["a finger on a tablet", { width: 1180, height: 820 }, true],
  ["a finger on a tablet held upright", { width: 820, height: 1180 }, true],
  ["a finger on a phone", { width: 412, height: 924 }, true],
  ["a finger on a small phone", { width: 375, height: 667 }, true],
  ["a finger on a phone held sideways", { width: 860, height: 412 }, true],
] as const)
  test.describe(`upgrades and supports, with ${name}`, () => {
    test.use({ hasTouch: touch });
    test("are dragged onto what their ability is for", async ({ page }) => {
      if (size.width < 768 || size.height < 500) await keepDrag(page, "dragToTarget", true);
      await dragsUpgradesAndSupports(page, "playmat", size, touch);
    });
  });

test.describe("a finger swiping along a phone's upgrades", () => {
  test.use({ hasTouch: true });
  test("uses none of them, wherever it lifts", async ({ page }) => {
    await keepDrag(page, "dragToTarget", true);
    await swipeAlongUpgradesUsesNothing(page, "playmat");
  });
});
