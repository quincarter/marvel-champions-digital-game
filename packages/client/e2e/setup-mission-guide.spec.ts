import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Mission guide over the setup screen (issue #1678): GUIDE beside MENU, in reach with a decision up and at the
 * mulligan, and Pause's Mission guide row. Back leaves setup as it was.
 */

/** Ultron's box has no rulebook here, so a one-off game's guide is its main scheme alone. */
const ULTRON = "screen=setup-deal&scenario=ultron&deck=core-spider-man-justice&seed=11";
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

test("a guide with one section opens on its words, not on a list of one row", async ({ page }, info) => {
  test.setTimeout(120_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openApp(page, ULTRON, { landing: "SetupDeal" });
  await waitFor(async () => ((await rectOf(page, "guide")) ? true : null), "GUIDE is on the bar", 60_000);
  await settle(page);

  await press(page, phone, "guide");
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await expect(guide(page).getByText("Put the Ultron Drones environment into play")).toBeInViewport();
  if (phone) {
    await expect(guide(page).locator('[data-stop^="toc:"]')).toHaveCount(0);
    await expect(guide(page).locator('[data-stop="contents"]')).toHaveCount(0);
  }
  // One press of Back is enough, by the button and by the keyboard.
  await closeGuide(page);
  await press(page, phone, "guide");
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await expect(guide(page)).toHaveCount(0);
  expect(await activeScenes(page)).toContain("SetupDeal");
  expect(errors).toEqual([]);
});

test("on a phone, a swipe over the text that lifts over the PDF button opens nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone has the button right over the text");
  test.setTimeout(120_000);
  // Without its rulebook the guide has one section, and the text holds the PDF button.
  await page.route(/mc55_trickster_takeover/, (route) => route.abort());
  await openApp(page, "screen=setup-deal&scenario=enchantress&deck=core-spider-man-justice&seed=11", {
    landing: "SetupDeal",
  });
  await waitFor(async () => ((await rectOf(page, "guide")) ? true : null), "GUIDE is on the bar", 60_000);
  await settle(page);
  await press(page, true, "guide");
  const pdf = guide(page).locator('[data-stop^="pdf:"]');
  await expect(pdf).toBeVisible({ timeout: 20_000 });

  const opened: string[] = [];
  page.context().on("page", (popup) => opened.push(popup.url()));
  const box = (await pdf.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const steps = 10;
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => [{ x, y: y + 250 - (250 * i) / steps, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(600);
  expect(opened).toEqual([]);
  // The same button does answer a tap, so the swipe was over a live control.
  await page.touchscreen.tap(x, y);
  await expect.poll(() => opened.length).toBe(1);
});

test("a rulebook that fails to load leaves the player on the section they opened", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  test.setTimeout(120_000);
  let fail = (): void => {};
  const held = new Promise<void>((resolve) => (fail = resolve));
  await page.route(/mc10_the_rise_of_red_skull/, async (route) => {
    await held;
    await route.abort();
  });
  await openApp(page, "screen=setup-deal&scenario=crossbones&deck=core-spider-man-justice&seed=11", {
    landing: "SetupDeal",
  });
  await waitFor(async () => ((await rectOf(page, "guide")) ? true : null), "GUIDE is on the bar", 60_000);
  await settle(page);
  await press(page, phone, "guide");
  await guide(page).locator('[data-stop^="toc:"]', { hasText: "Main scheme setup" }).click({ timeout: 20_000 });
  const heading = guide(page).locator("mc-reader-text").getByText("Main scheme setup");
  await expect(heading).toBeVisible();
  // The failure adds a section over it, which the list shows beside the text on a wide screen.
  const story = guide(page).locator('[data-stop^="toc:"]', { hasText: "This mission" });
  await expect(story).toHaveCount(0);
  fail();
  if (!phone) await expect(story).toHaveCount(1);
  else await expect(guide(page).locator('[data-stop="prev"]')).toBeEnabled();
  await expect(heading).toBeVisible();
});
