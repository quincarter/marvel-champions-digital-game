import { expect, test, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { installWave6Helpers, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * The campaigns' signature moments on the Lit campaign pages (#1682), with the suite's reduced motion: the Briefing's
 * wanted wall (Mutant Genesis) and photograph (NeXt Evolution) and the Aftermath's moment (Agents of S.H.I.E.L.D.) stand
 * inside the visible page, cover no control, and are still.
 */

type Seed = "seedMutGenWall" | "seedNextEvolScarred" | "seedAosWon";

async function openCampaignPage(page: Page, seed: Seed, scene: "CampaignBriefing" | "CampaignAftermath") {
  const errors = trackErrors(page);
  // Turns the between-mission story pages off too.
  await installWave6Helpers(page);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title");
  const runId = await page.evaluate(async (which) => {
    const fixtures = (window as unknown as { __mcCampaign: Record<string, (stop?: string) => Promise<unknown>> })
      .__mcCampaign;
    const stop = { seedMutGenWall: undefined, seedNextEvolScarred: undefined, seedAosWon: "afterIssue2" }[which];
    const run = (await fixtures[which]!(stop)) as { id?: string; runId?: string };
    return (run.runId ?? run.id)!;
  }, seed);
  await page.evaluate(
    ([id, key]) => {
      const game = (window as unknown as { __mcGame: any }).__mcGame;
      for (const running of game.scene.getScenes(true))
        if (running.sys.settings.key !== "MusicScene") game.scene.stop(running.sys.settings.key);
      game.scene.start(key, { runId: id });
    },
    [runId, scene] as const,
  );
  await waitForScene(page, scene, 60_000);
  return errors;
}

/**
 * A won issue opens on its comic read: its own Next button, beat by beat, until the log (and its moment) is up. Never a
 * key: one pressed as the comic closes would move the log on.
 */
async function pastTheComic(page: Page, tag: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const next = page.locator('mc-aftermath-comic [data-stop="next"]');
        // Gone between the look and the press: the comic has closed, which is the point.
        if (await next.isVisible()) await next.click({ timeout: 1000 }).catch(() => {});
        return page.locator(tag).isVisible();
      },
      { timeout: 90_000, intervals: [700] },
    )
    .toBe(true);
}

/**
 * The controls a press could be meant for that the moment stands over: for every button and focus stop on the page, what
 * is drawn at its middle, through the shadow roots, must not be part of the moment.
 */
const coveredControls = (page: Page, moment: string): Promise<string[]> =>
  page.evaluate((tag) => {
    const every = (root: Document | ShadowRoot): Element[] =>
      [...root.querySelectorAll("*")].flatMap((el) => [el, ...(el.shadowRoot ? every(el.shadowRoot) : [])]);
    const inMoment = (node: Node | null): boolean => {
      for (let at = node; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null)
        if ((at as Element).localName === tag) return true;
      return false;
    };
    const covered: string[] = [];
    for (const control of every(document).filter((el) => el.matches("button, [data-stop]") && !inMoment(el))) {
      const box = control.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (box.width === 0 || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot) {
        const deeper: Element | null = hit.shadowRoot.elementFromPoint(x, y);
        if (!deeper || deeper === hit) break;
        hit = deeper;
      }
      if (inMoment(hit)) covered.push(control.getAttribute("data-stop") ?? control.textContent!.trim());
    }
    return covered;
  }, moment);

async function expectStandingClear(page: Page, tag: string): Promise<void> {
  const moment = page.locator(tag);
  await expect(moment).toBeVisible({ timeout: 60_000 });
  await settle(page, { quietMs: 400, maxMs: 3000 });
  const box = (await moment.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(await coveredControls(page, tag)).toEqual([]);
  // Less motion: the finished picture at once, with nothing still moving.
  await expect(moment).not.toHaveAttribute("entering");
  expect(
    await moment.evaluate(
      (el) => el.shadowRoot!.getAnimations().filter((animation) => animation.playState === "running").length,
    ),
  ).toBe(0);
}

for (const { name, seed, scene, tag } of [
  { name: "the Briefing's wanted wall", seed: "seedMutGenWall", scene: "CampaignBriefing", tag: "mc-moment-wanted" },
  { name: "Hope's photograph", seed: "seedNextEvolScarred", scene: "CampaignBriefing", tag: "mc-moment-photograph" },
  { name: "the Aftermath's Executive Board", seed: "seedAosWon", scene: "CampaignAftermath", tag: "mc-moment-board" },
] as const) {
  test(`${name} stands in the page, covers no control and is still`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const errors = await openCampaignPage(page, seed, scene);
    if (scene === "CampaignAftermath") await pastTheComic(page, tag);
    await expectStandingClear(page, tag);
    await page.screenshot({ path: info.outputPath(`${tag}.png`) });
    if (tag === "mc-moment-photograph") await expect(page.locator(`${tag} .scratch`)).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}
