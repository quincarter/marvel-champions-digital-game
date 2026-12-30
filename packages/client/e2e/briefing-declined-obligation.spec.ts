import { expect, test, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * Issue #1795: in a Rise of Red Skull expert campaign each player "may add 1 random obligation" to heal (MC10 p. 7).
 * A player who declined got one anyway once a mode was changed or a deck was opened, because the Briefing composes the
 * issue again from the answers it kept and put the declined draw back as a taken one.
 */
const SCENE = "CampaignBriefing";

const keys = async (page: Page): Promise<string[]> =>
  (await screens(page)).includes(SCENE) ? ((await routeStops(page, SCENE))?.stops ?? []).map((stop) => stop.key) : [];

const obligations = (page: Page, runId: string): Promise<unknown[]> =>
  page.evaluate(async (id) => {
    const { service } = (
      window as unknown as {
        __mcCampaign: { service: { load(id: string): Promise<{ seats: { fields: Record<string, unknown> }[] }> } };
      }
    ).__mcCampaign;
    return (await service.load(id)).seats.map((seat) => seat.fields.obligations ?? null);
  }, runId);

const expertIssue = (page: Page, runId: string): Promise<boolean> =>
  page.evaluate(async (id) => {
    const { service } = (
      window as unknown as {
        __mcCampaign: { service: { load(id: string): Promise<{ issueModes?: { expert?: true } }> } };
      }
    ).__mcCampaign;
    return (await service.load(id)).issueModes?.expert === true;
  }, runId);

/** The issue is ready to open, with nothing asked on the way to it. */
async function readyUnasked(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const now = await keys(page);
        return now.includes("call-decline") ? "asked again" : now.includes("open") ? "ready" : "composing";
      },
      { timeout: 30_000 },
    )
    .toMatch(/ready|asked again/);
  expect(await keys(page), "the obligation is not asked again").not.toContain("call-decline");
}

test("a declined obligation stays declined through a mode change and a deck visit", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title");
  const runId = await page.evaluate(async () => {
    const handle = (
      window as unknown as { __mcCampaign: { seed(stop: string, options: object): Promise<{ id: string }> } }
    ).__mcCampaign;
    return (await handle.seed("afterIssue1", { expertCampaign: true })).id;
  });
  await page.evaluate((id) => {
    const game = (window as unknown as { __mcGame: any }).__mcGame;
    for (const scene of game.scene.getScenes(true))
      if (scene.sys.settings.key !== "MusicScene") game.scene.stop(scene.sys.settings.key);
    game.scene.start("CampaignBriefing", { runId: id });
  }, runId);

  // Both heroes decline; the issue's opening comic, if it plays, is skipped.
  let declined = 0;
  await expect
    .poll(
      async () => {
        if ((await screens(page)).includes("CampaignOpener")) await clickStop(page, "skip", "CampaignOpener");
        const now = await keys(page);
        if (now.includes("call-decline")) {
          await clickStop(page, "call-decline", SCENE);
          await settle(page);
          declined++;
        }
        return now.includes("open");
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  expect(declined, "one offer for each hero").toBe(2);
  expect(await obligations(page, runId)).toEqual([null, null]);

  await clickStop(page, "mode:expert:on", SCENE);
  await settle(page);
  await readyUnasked(page);
  // The press took: the issue was composed again as Expert, rather than left as it was.
  expect(await expertIssue(page, runId), "the issue is Expert now").toBe(true);
  expect(await obligations(page, runId), "after a mode change").toEqual([null, null]);
  const dir = process.env.E2E_SHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/briefing-declined-obligation.png` });

  await clickStop(page, "deck-seat-1", SCENE);
  await waitForScene(page, "DeckBuilder");
  await settle(page);
  await clickStop(page, "back", "DeckBuilder");
  await waitForScene(page, SCENE);
  await readyUnasked(page);
  expect(await obligations(page, runId), "after a deck visit").toEqual([null, null]);
  expect(errors).toEqual([]);
});
