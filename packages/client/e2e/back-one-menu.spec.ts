import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { clickStop, hasStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * One menu back from a result (issue #1521, reported by GarethMagi): a standalone game's Game Over goes back to the villain
 * list (Scenario select) by its own button and by Escape, and the campaign Finale goes back to the Saga's campaign list by
 * the outline button beside Reread. `SHOTS=<dir>` saves a picture of each screen for the PR.
 */

const SHOTS = process.env.BACK_ONE_MENU_SHOTS ?? "";

/** A plain single player Rhino game, conceded, on its Game Over: the way Pause's own concede gets there. */
async function concededGame(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: { start: (cfg: unknown) => Promise<void>; dispatch: (c: unknown) => Promise<boolean>; state: any };
      };
    };
    const { store } = appSession();
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "tigra-aggression" }],
      seed: 5,
    });
    await store.dispatch({ type: "concede", playerId: store.state.perspectiveId });
    const game = (window as any).__mcGame;
    for (const s of game.scene.getScenes(true)) game.scene.stop(s.sys.settings.key);
    game.scene.start("GameOver");
  });
  await waitForScene(page, "GameOver", 30000);
  await settle(page, { quietMs: 600, maxMs: 4000 });
}

test("Game Over's Back to villains opens the villain list, on screen and apart from the other buttons", async ({
  page,
}, info) => {
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await concededGame(page);
  const stops = (await routeStops(page, "GameOver"))?.stops ?? [];
  const villains = stops.find((stop) => stop.key === "villains");
  expect(villains, "Back to villains is a stop").toBeTruthy();
  const viewport = page.viewportSize()!;
  expect(villains!.rect.x + villains!.rect.width).toBeLessThanOrEqual(viewport.width);
  expect(villains!.rect.y + villains!.rect.height).toBeLessThanOrEqual(viewport.height);
  for (const other of stops.filter((stop) => stop !== villains)) {
    const a = villains!.rect;
    const b = other.rect;
    const overlap = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    expect(overlap, `Back to villains and ${other.key} overlap`).toBe(false);
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/game-over-${info.project.name}.png` });
  await clickStop(page, "villains", "GameOver");
  await waitForScene(page, "ScenarioSelect", 30000);
  expect(errors).toEqual([]);
});

test("Escape on a standalone Game Over goes back to the villain list", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await concededGame(page);
  await page.keyboard.press("Escape");
  await waitForScene(page, "ScenarioSelect", 30000);
  expect(errors).toEqual([]);
});

test("the campaign Finale's Back to the saga opens the campaign list", async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "unlock=all");
  const runId = await page.evaluate(async () => {
    const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as {
      seedNextEvolRun(service: unknown, stop: string): Promise<{ id: string }>;
    };
    const service = (window as unknown as { __mcCampaign: { service: unknown } }).__mcCampaign.service;
    return (await fixtures.seedNextEvolRun(service, "finished")).id;
  });
  await page.evaluate((id) => {
    const game = (window as unknown as { __mcGame: any }).__mcGame;
    for (const scene of game.scene.getScenes(true))
      if (scene.sys.settings.key !== "MusicScene") game.scene.stop(scene.sys.settings.key);
    game.scene.start("CampaignFinale", { runId: id });
  }, runId);
  await waitForScene(page, "CampaignFinale", 40000);
  await expect.poll(() => hasStop(page, "back", "CampaignFinale"), { timeout: 20000 }).toBe(true);
  await settle(page, { quietMs: 800, maxMs: 4000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/finale-${info.project.name}.png` });
  await clickStop(page, "back", "CampaignFinale");
  await waitForScene(page, "CampaignSaga", 30000);
  expect(errors).toEqual([]);
});
