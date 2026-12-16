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

/** A phone held sideways draws the wide layout on a short screen: Back to villains shares Back to title's row there. */
for (const size of [
  { name: "pixel-landscape", width: 924, height: 412, lang: "en" },
  { name: "short-landscape", width: 860, height: 360, lang: "en" },
  { name: "short-landscape-es", width: 860, height: 360, lang: "es" },
]) {
  test(`Game Over keeps every button on screen and apart on a phone held sideways (${size.name})`, async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    if (size.lang === "es")
      await page.addInitScript(() =>
        localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" })),
      );
    await openApp(page, "unlock=all");
    await concededGame(page);
    const stops = (await routeStops(page, "GameOver"))?.stops ?? [];
    expect(stops.map((stop) => stop.key)).toContain("villains");
    // The half-width Back to villains wraps its label, and the whole label stays inside its button, at a readable size.
    const villainsRect = stops.find((stop) => stop.key === "villains")!.rect;
    const label = await page.evaluate((r) => {
      const scene = (window as any).__mcGame.scene.getScene("GameOver");
      const all: any[] = [];
      const walk = (list: any[]): void => {
        for (const child of list) {
          all.push(child);
          if (Array.isArray(child.list)) walk(child.list);
        }
      };
      walk(scene.children.list);
      const text = all.find((child: any) => {
        if (child.type !== "Text" || !/villa/i.test(child.text)) return false;
        const b = child.getBounds();
        return b.centerX > r.x && b.centerX < r.x + r.width && b.centerY > r.y && b.centerY < r.y + r.height;
      });
      if (!text) return null;
      const b = text.getBounds();
      return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, size: parseFloat(text.style.fontSize) };
    }, villainsRect);
    expect(label, "Back to villains has its label").not.toBeNull();
    expect(label!.x).toBeGreaterThanOrEqual(villainsRect.x);
    expect(label!.right).toBeLessThanOrEqual(villainsRect.x + villainsRect.width);
    expect(label!.y).toBeGreaterThanOrEqual(villainsRect.y);
    expect(label!.bottom).toBeLessThanOrEqual(villainsRect.y + villainsRect.height);
    expect(label!.size).toBeGreaterThanOrEqual(12);
    for (const stop of stops) {
      const r = stop.rect;
      expect(r.x, `${stop.key} left`).toBeGreaterThanOrEqual(0);
      expect(r.y, `${stop.key} top`).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width, `${stop.key} right`).toBeLessThanOrEqual(size.width);
      expect(r.y + r.height, `${stop.key} bottom`).toBeLessThanOrEqual(size.height);
    }
    for (let i = 0; i < stops.length; i++) {
      for (let j = i + 1; j < stops.length; j++) {
        const a = stops[i]!.rect;
        const b = stops[j]!.rect;
        const overlap = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
        expect(overlap, `${stops[i]!.key} and ${stops[j]!.key} overlap`).toBe(false);
      }
    }
    // The table panel gives way rather than show between the buttons: no "THE TABLE" heading under a button.
    const tableHeadingUnderButtons = await page.evaluate(
      (rects) => {
        const game = (window as any).__mcGame;
        const scene = game.scene.getScene("GameOver");
        return scene.children.list.some((child: any) => {
          if (child.type !== "Text" || !/^the table$/i.test(child.text)) return false;
          const b = child.getBounds();
          return rects.some((r: any) => b.x < r.x + r.width && b.right > r.x && b.y < r.y + r.height && b.bottom > r.y);
        });
      },
      stops.map((stop) => stop.rect),
    );
    expect(tableHeadingUnderButtons).toBe(false);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/game-over-${size.name}.png` });
    await clickStop(page, "villains", "GameOver");
    await waitForScene(page, "ScenarioSelect", 30000);
    expect(errors).toEqual([]);
  });
}

test("Escape on a standalone Game Over first marks Back to villains, then takes it", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await concededGame(page);
  // One press too many from skipping the villain phase must not leave the result unread.
  await page.keyboard.press("Escape");
  await settle(page, { quietMs: 300, maxMs: 1500 });
  expect(await page.evaluate(() => (window as any).__mcGame.scene.isActive("GameOver"))).toBe(true);
  expect(await page.evaluate(() => (window as any).__mcGame.scene.isActive("ScenarioSelect"))).toBe(false);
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
