import { expect, test, type Page } from "@playwright/test";
import {
  clickStop,
  installWave6Helpers,
  routeStops,
  trackErrors,
  visibleTexts,
  waitForScene,
} from "./wave6-helpers-a.js";

/**
 * Issue #1680 and #1681: a won issue's Aftermath says what went in the log, why and what it changes, after the comic of a
 * page-based box too; the Dossier marks what the last issue changed until that tab has been seen; and right after a loss the
 * villain tears through the page into Rewind, once. The runs are the `__mcCampaign` QA fixtures.
 */

type Seeded = { readonly id?: string; readonly runId?: string };

/** Opens a campaign screen straight on a seeded run, as `campaign-aftermath-scroll.spec.ts` does. */
async function openOn(
  page: Page,
  scene: string,
  seed: string,
  stop: string,
  data: object = {},
  beforeOpening?: () => Promise<unknown>,
): Promise<string> {
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title");
  const runId = await page.evaluate(
    async ([name, at]) => {
      const seeds = (window as unknown as { __mcCampaign: Record<string, (stop: string) => Promise<Seeded>> })
        .__mcCampaign;
      const run = await seeds[name!]!(at!);
      return (run.runId ?? run.id)!;
    },
    [seed, stop],
  );
  await beforeOpening?.();
  await show(page, scene, { runId, ...data });
  return runId;
}

async function show(page: Page, scene: string, data: object): Promise<void> {
  await page.evaluate(
    ([key, to]) => {
      const game = (window as unknown as { __mcGame: any }).__mcGame;
      for (const open of game.scene.getScenes(true))
        if (open.sys.settings.key !== "MusicScene") game.scene.stop(open.sys.settings.key);
      game.scene.start(key, to);
    },
    [scene, data] as const,
  );
  await waitForScene(page, scene, 40_000);
}

const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  ((await routeStops(page, scene))?.stops ?? []).map((stop) => stop.key);

const said = async (page: Page, scene: string): Promise<string> =>
  (await visibleTexts(page))
    .filter((text) => text.scene === scene)
    .map((text) => text.text)
    .join(" ");

/** Every entrance a page plays, as `tag:scene`, kept however fast it is over. */
async function recordEntrances(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const played: string[] = [];
    (window as unknown as { __played: string[] }).__played = played;
    const set = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name: string, value: string) {
      if (name === "entering") played.push(`${this.localName}:${value}`);
      set.call(this, name, value);
    };
  });
  return () => page.evaluate(() => (window as unknown as { __played: string[] }).__played);
}

test("after the comic the Aftermath says what was logged, why and what next, then goes on", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openOn(page, "CampaignAftermath", "seedGmwWon", "fresh");
  await expect.poll(() => stopKeys(page, "CampaignAftermath"), { timeout: 60_000 }).toContain("next");
  for (let beat = 0; beat < 12 && (await stopKeys(page, "CampaignAftermath")).includes("next"); beat++)
    await clickStop(page, "next", "CampaignAftermath");
  await expect.poll(() => stopKeys(page, "CampaignAftermath")).toEqual(["next-issue"]);
  const log = await said(page, "CampaignAftermath");
  expect(log).toContain("WHAT WENT IN THE LOG");
  expect(log).toMatch(/units → Groot/);
  expect(log).toContain("MC16 p. 8");
  expect(log).toContain("Issue #2:");
  await clickStop(page, "next-issue", "CampaignAftermath");
  await waitForScene(page, "CampaignOpener", 40_000);
  expect(errors).toEqual([]);
});

test("the Dossier marks the last issue's changes until the tab has been seen", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  const runId = await openOn(page, "CampaignDossier", "seedGmw", "afterIssue1");
  const marks = page.locator("mc-campaign-mark");
  const dossier = page.locator("mc-dossier-page");
  await expect(marks).toHaveCount(2, { timeout: 30_000 });
  await expect(marks.first()).toHaveText(/new · helps you/i);
  await show(page, "CampaignDossier", { runId });
  await expect(dossier).toContainText(/groot/i, { timeout: 30_000 });
  await expect(marks).toHaveCount(0);
  // Another tab has not been seen yet.
  await show(page, "CampaignDossier", { runId, tab: "log" });
  await expect(marks.first()).toHaveText(/new · helps you/i, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("with Reduced motion a loss shows Rewind at once", async ({ page }) => {
  test.setTimeout(120_000);
  const entrances = await recordEntrances(page);
  await installWave6Helpers(page);
  await openOn(page, "CampaignRewind", "seedGmw", "lostIssue3", { nodeId: "escape-the-museum", fresh: true });
  await expect.poll(() => stopKeys(page, "CampaignRewind"), { timeout: 30_000 }).toContain("rewind");
  expect(await entrances()).toEqual([]);
});

/**
 * Keeps every entrance open, so a press lands on it however slow the machine is. Animations stop once `freeze` is called (the
 * app's own opening waits for some) and run again after `freeze(false)`.
 */
async function holdEntrances(page: Page): Promise<(stopped?: boolean) => Promise<unknown>> {
  await page.addInitScript(() => void ((globalThis as { __mcHoldEntrances?: boolean }).__mcHoldEntrances = true));
  const animations = await page.context().newCDPSession(page);
  await animations.send("Animation.enable");
  return (stopped = true) => animations.send("Animation.setPlaybackRate", { playbackRate: stopped ? 0 : 1 });
}

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the villain tears through after a loss once, and a press on the tear only ends it", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackErrors(page);
    const entrances = await recordEntrances(page);
    await installWave6Helpers(page);
    const nodeId = "escape-the-museum";
    const freeze = await holdEntrances(page);
    const runId = await openOn(page, "CampaignRewind", "seedGmw", "lostIssue3", { nodeId, fresh: true }, freeze);
    const tear = page.locator("mc-rewind-tear");
    await expect(tear).toBeVisible({ timeout: 30_000 });
    const button = page.locator('[data-stop="rewind"]').first();
    const box = (await button.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tear).toBeHidden();
    await freeze(false);
    // The covered button took nothing: still here, and the second press is its own.
    await expect.poll(() => stopKeys(page, "CampaignRewind")).toContain("rewind");
    await show(page, "CampaignRewind", { runId, nodeId, fresh: true });
    await expect.poll(entrances).toEqual(["mc-rewind-page:tear", "mc-rewind-page:back"]);
    await clickStop(page, "rewind", "CampaignRewind");
    await waitForScene(page, "CampaignBriefing", 40_000);
    expect(errors).toEqual([]);
  });

  test("a key that ends the tear does not also press the button under it", async ({ page }) => {
    test.setTimeout(120_000);
    await installWave6Helpers(page);
    const freeze = await holdEntrances(page);
    await openOn(page, "CampaignRewind", "seedGmw", "lostIssue3", { nodeId: "escape-the-museum", fresh: true }, freeze);
    const tear = page.locator("mc-rewind-tear");
    await expect(tear).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press("Enter", { delay: 200 });
    await expect(tear).toBeHidden();
    await freeze(false);
    await expect.poll(() => stopKeys(page, "CampaignRewind")).toContain("rewind");
    await page.keyboard.press("Enter");
    await waitForScene(page, "CampaignBriefing", 40_000);
  });
});
