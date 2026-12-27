import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Mission guide (issue #1678): the box's insert for the current scenario, in the reader, over the campaign Briefing
 * or Pause. Back leaves the opener as it was, and on a phone a swipe over the text that lifts over a button only scrolls
 * (CLAUDE.md, no tap on finger lift).
 */

const guide = (page: Page) => page.locator('#mc-ui [data-scene="MissionGuideOverlay"] mc-reader-page');
const stop = (page: Page, key: string) => guide(page).locator(`[data-stop="${key}"]`);
const pause = (page: Page) => page.locator('#mc-ui [data-scene="PauseOverlay"] mc-pause-page');

async function openBriefing(page: Page): Promise<void> {
  await openApp(page, "unlock=all");
  const runId = await page.evaluate(async () => {
    const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as {
      seedAosRun(service: unknown, stop: string): Promise<{ id: string }>;
    };
    const service = (window as unknown as { __mcCampaign: { service: unknown } }).__mcCampaign.service;
    return (await fixtures.seedAosRun(service, "afterIssue1")).id;
  });
  await page.evaluate((id) => {
    type Game = { scene: { getScenes(on: boolean): { sys: { settings: { key: string } } }[] } & SceneOps };
    type SceneOps = { stop(key: string): void; start(key: string, data: object): void };
    const game = (window as unknown as { __mcGame: Game }).__mcGame;
    for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.sys.settings.key);
    game.scene.start("CampaignBriefing", { runId: id });
  }, runId);
}

test("the Briefing's Mission guide button opens the guide, and Back returns to the Briefing", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openBriefing(page);
  const button = page.locator('mc-briefing-page [data-stop="mission-guide"]');
  await expect(button).toBeInViewport({ timeout: 30_000 });
  await button.click();
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await expect(guide(page).getByText("This mission").first()).toBeVisible();
  await expect(guide(page).getByText("Main scheme setup").first()).toBeVisible();

  await stop(page, "back").click();
  await expect(guide(page)).toHaveCount(0);
  await expect(button).toBeVisible();
  expect(errors).toEqual([]);
});

test("Pause's Mission guide row opens the guide over the game", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openApp(page, "screen=pause", { landing: "PauseOverlay" });
  await expect(pause(page)).toBeVisible();
  if (phone) await pause(page).locator('[data-stop="quick-toggle"]').click();
  await pause(page)
    .locator(`[data-stop="${phone ? "quick:missionGuide" : "mission-guide"}"]`)
    .click();
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await expect(stop(page, "toc:0")).toBeVisible();

  await stop(page, "back").click();
  await expect(guide(page)).toHaveCount(0);
  await expect(pause(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("on a phone, a swipe over the guide's text that lifts over NEXT turns no page", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone shows the text alone over the foot buttons");
  const errors = trackPageErrors(page);
  // From the Briefing: a campaign box has many sections, so NEXT is live.
  await openBriefing(page);
  await page.locator('mc-briefing-page [data-stop="mission-guide"]').click({ timeout: 30_000 });
  await expect(
    guide(page)
      .getByText(/^Rulebook · /)
      .first(),
  ).toBeAttached({ timeout: 20_000 });
  await stop(page, "toc:0").click();
  await expect(stop(page, "next")).toBeVisible();
  const counter = guide(page).locator("mc-top-bar .right");
  const before = await counter.textContent();

  const next = (await stop(page, "next").boundingBox())!;
  const to = { x: next.x + next.width / 2, y: next.y + next.height / 2 };
  const from = { x: to.x, y: to.y - 250 };
  const steps = 10;
  const at = (i: number) => ({ x: from.x, y: from.y + ((to.y - from.y) * i) / steps, id: 1 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();

  await expect(counter).toHaveText(before!);
  // The same button does answer a tap, so the swipe above was over a live control.
  await page.touchscreen.tap(to.x, to.y);
  await expect(counter).not.toHaveText(before!);
  expect(errors).toEqual([]);
});

test("Pause during a campaign battle lists the rule notes told so far", async ({ page }, info) => {
  test.setTimeout(120_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await page.goto("/?screen=campaign-battle&stop=fresh");
  await page.waitForFunction(() => !!(window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug, undefined, {
    timeout: 60_000,
  });
  // The setup's own choices, with their fewest picks, until the first turn: the battle has said nothing before it.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const { appSession } = (await import("/src/session.ts")) as typeof import("../src/session.js");
          const { store } = appSession();
          const actions = store.state.legal?.actions;
          if (actions?.kind === "choice") {
            const { options, minSelections } = actions.choice;
            await store.resolveChoice(options.slice(0, minSelections).map((option) => option.optionId));
          }
          return store.state.legal?.actions.kind;
        }),
      { timeout: 60_000 },
    )
    .toBe("turn");
  // Escape closes what is up (a line, a splash), then opens Pause.
  await expect
    .poll(
      async () => {
        if (await pause(page).isVisible()) return true;
        await page.keyboard.press("Escape");
        return false;
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toBe(true);
  if (phone) await pause(page).locator('[data-stop="quick-toggle"]').click();
  await pause(page)
    .locator(`[data-stop="${phone ? "quick:missionGuide" : "mission-guide"}"]`)
    .click();
  await expect(guide(page)).toBeVisible({ timeout: 20_000 });
  await guide(page).getByText("Told in this battle").first().click();
  await expect(guide(page).getByText("Defeat Secure the Landing Pad and Cosmo joins you.").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("a rulebook that fails to load leaves the player on the section they opened", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a wide screen has the list beside the text, where the change shows");
  let fail = (): void => {};
  const held = new Promise<void>((resolve) => (fail = resolve));
  await page.route(/mc50_agents_of_shield/, async (route) => {
    await held;
    await route.abort();
  });
  await openBriefing(page);
  await page.locator('mc-briefing-page [data-stop="mission-guide"]').click({ timeout: 30_000 });
  const row = (title: RegExp) => guide(page).locator('[data-stop^="toc:"]', { hasText: title });
  await row(/^\s*Main scheme setup/).click({ timeout: 20_000 });
  const open = guide(page).getByRole("heading", { name: "Main scheme setup" });
  await expect(open).toBeVisible();
  await expect(row(/^\s*This mission/)).toHaveCount(0);
  // The story stands in for the book, a section over the open one.
  fail();
  await expect(row(/^\s*This mission/)).toHaveCount(1);
  await expect(open).toBeVisible();
});
