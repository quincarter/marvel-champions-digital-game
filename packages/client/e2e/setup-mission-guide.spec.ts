import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Mission guide over the setup screen (issue #1678): GUIDE beside MENU, in reach with a decision up and at the
 * mulligan, and Pause's Mission guide row. Back leaves setup as it was.
 */

const SETUP = "screen=setup-deal&scenario=tower-defense&deck=core-spider-man-justice&seed=11";

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const guide = (page: Page) => page.locator('#mc-ui [data-scene="MissionGuideOverlay"] mc-reader-page');
const pause = (page: Page) => page.locator('#mc-ui [data-scene="PauseOverlay"] mc-pause-page');

const rectOf = async (page: Page, key: string): Promise<Rect | null> => {
  const rects = await page.evaluate(
    () =>
      (window as unknown as { __mcSetupDealDebug?: { rects(): [string, Rect][] } }).__mcSetupDealDebug?.rects() ?? [],
  );
  return new Map(rects).get(key) ?? null;
};

const press = async (page: Page, phone: boolean, key: string): Promise<void> => {
  const rect = (await rectOf(page, key))!;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
};

const closeGuide = async (page: Page): Promise<void> => {
  await guide(page).locator('[data-stop="back"]').click();
  await expect(guide(page)).toHaveCount(0);
  await settle(page);
};

const decisionUp = async (page: Page): Promise<void> => {
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "a setup decision is up",
    60_000,
  );
  await settle(page);
};

test("GUIDE opens the Mission guide over a decision and at the mulligan, and so does Pause", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openApp(page, SETUP, { landing: "SetupDeal" });
  await decisionUp(page);

  await press(page, phone, "guide");
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await closeGuide(page);
  expect(await activeScenes(page), "the decision is still asked").toContain("ChoiceOverlay");

  // Pause's own row, over setup.
  await press(page, phone, "menu");
  await expect(pause(page)).toBeVisible({ timeout: 20_000 });
  if (phone) await pause(page).locator('[data-stop="quick-toggle"]').click();
  await pause(page)
    .locator(`[data-stop="${phone ? "quick:missionGuide" : "mission-guide"}"]`)
    .click();
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await closeGuide(page);
  await expect(pause(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pause(page)).toHaveCount(0);
  await settle(page);

  // Answer the Besieger, then the button at the mulligan.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { game: { pendingChoice: { options: { optionId: string }[] } } };
          resolveChoice: (ids: string[]) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    await store.resolveChoice([store.state.game.pendingChoice.options[0]!.optionId]);
  });
  await waitFor(async () => ((await rectOf(page, "confirm")) ? true : null), "the mulligan is asked", 60_000);
  await settle(page);
  await press(page, phone, "guide");
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await closeGuide(page);
  expect(await activeScenes(page)).toContain("SetupDeal");
  expect(errors).toEqual([]);
});
