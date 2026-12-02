import { expect, test, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The pop-ups launched over the Title are DOM overlays (`mc-confirm-prompt`) on the shared overlay layer: the Title page stays
 * drawn under the scrim and is inert while one is up, the canvas stays hidden (Phaser asleep), and the buttons answer.
 */

const launch = (page: Page, key: string, data: object = {}): Promise<void> =>
  page.evaluate(
    ([k, d]) => {
      const game = (window as unknown as { __mcGame: { scene: { run(key: string, data?: object): void } } }).__mcGame;
      const flags = ((window as unknown as { __mcFlags?: Record<string, number> }).__mcFlags ??= {});
      const data2 = {
        ...(d as object),
        onResume: () => (flags.resume = (flags.resume ?? 0) + 1),
        onContinuePlain: () => (flags.plain = (flags.plain ?? 0) + 1),
        from: "Title",
      };
      game.scene.run(k as string, data2);
    },
    [key, data] as const,
  );

const canvasState = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.querySelector<HTMLElement>("mc-app")?.dataset.canvas);

test("the tutorial resume question is a DOM box over the dimmed Title, and its buttons answer", async ({ page }) => {
  await installPageHelpers(page);
  await openApp(page, "");
  await launch(page, "TutorialResumeConfirmOverlay", {
    title: "Resume the tutorial at lesson 2?",
    body: "Finished lessons stay done.",
    resumeLabel: "Resume tutorial",
  });
  await waitFor(
    async () => ((await activeScenes(page)).includes("TutorialResumeConfirmOverlay") ? true : null),
    "the question is up",
    15_000,
  );
  const box = page.locator('[data-scene="TutorialResumeConfirmOverlay"] mc-confirm-prompt');
  await expect(box).toBeVisible();
  await expect(box.getByText("Resume the tutorial at lesson 2?")).toBeVisible();
  // The Title is still the page under it: visible, inert, and the canvas is not brought up.
  expect(await page.locator("#mc-outlet").evaluate((el) => el.hasAttribute("inert"))).toBe(true);
  await expect(page.locator('[data-scene="Title"] mc-title-page')).toBeVisible();
  expect(await canvasState(page)).toBe("hidden");

  await box.getByText("Resume tutorial", { exact: true }).click();
  await waitFor(
    async () => ((await activeScenes(page)).includes("TutorialResumeConfirmOverlay") ? null : true),
    "the question closes",
    15_000,
  );
  expect(await page.evaluate(() => (window as unknown as { __mcFlags: Record<string, number> }).__mcFlags.resume)).toBe(
    1,
  );
  // The page is live again.
  await waitFor(
    async () => ((await page.locator("#mc-outlet").evaluate((el) => el.hasAttribute("inert"))) ? null : true),
    "page live",
    5_000,
  );
});

test("Escape on the question cancels it with neither answer", async ({ page }) => {
  await installPageHelpers(page);
  await openApp(page, "");
  await launch(page, "TutorialResumeConfirmOverlay", {
    title: "Resume?",
    body: "Body.",
    resumeLabel: "Resume tutorial",
  });
  await waitFor(
    async () => ((await activeScenes(page)).includes("TutorialResumeConfirmOverlay") ? true : null),
    "the question is up",
    15_000,
  );
  await page.keyboard.press("Escape");
  await waitFor(
    async () => ((await activeScenes(page)).includes("TutorialResumeConfirmOverlay") ? null : true),
    "the question closes",
    15_000,
  );
  const flags = await page.evaluate(() => (window as unknown as { __mcFlags: Record<string, number> }).__mcFlags);
  expect(flags.resume ?? 0).toBe(0);
  expect(flags.plain ?? 0).toBe(0);
});
