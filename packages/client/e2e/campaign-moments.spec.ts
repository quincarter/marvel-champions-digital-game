import { expect, test, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { installWave6Helpers, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * The campaigns' signature moments on the Lit campaign pages (#1682), with the suite's reduced motion: the Briefing's
 * wanted wall (Mutant Genesis) and photograph (NeXt Evolution), the Aftermath's four (Agents of S.H.I.E.L.D., Sinister
 * Motives, Fear No Evil, Age of Apocalypse) and a finished run's on the Finale stand inside the page, cover no control,
 * and are still.
 */

/** A hook on `__mcCampaign`, or `finishedFne`: Fear No Evil played to its end. */
type Seed =
  | "seedMutGenWall"
  | "seedNextEvolScarred"
  | "seedAosWon"
  | "seedSmWon"
  | "seedFneWon"
  | "seedAoaWon"
  | "finishedFne";
type Scene = "CampaignBriefing" | "CampaignAftermath" | "CampaignFinale";

async function openCampaignPage(page: Page, seed: Seed, scene: Scene) {
  const errors = trackErrors(page);
  // Turns the between-mission story pages off too.
  await installWave6Helpers(page);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title");
  const runId = await page.evaluate(async (which) => {
    const hooks = (window as unknown as { __mcCampaign: Record<string, (stop?: string) => Promise<unknown>> })
      .__mcCampaign;
    if (which === "finishedFne") {
      const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as {
        seedFinishedRun(service: unknown, campaignId: string): Promise<{ id: string }>;
      };
      return (await fixtures.seedFinishedRun((hooks as unknown as { service: unknown }).service, "fne")).id;
    }
    // Each other hook's own default is a fresh run's first issue, won.
    const run = (await hooks[which]!(which === "seedAosWon" ? "afterIssue2" : undefined)) as {
      id?: string;
      runId?: string;
    };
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
 * A won issue opens on its comic read, and some ask each hero a question before the log: the comic's own Next button,
 * then each column's first choice and the bar's button, until the log (and its moment) is up. Never a key: one pressed
 * as the comic closes would move the log on.
 */
async function toTheLog(page: Page, tag: string): Promise<void> {
  // Gone between the look and the press is the step having happened.
  const press = async (selector: string): Promise<void> => {
    const target = page.locator(selector).first();
    if (await target.isVisible()) await target.click({ timeout: 1000 }).catch(() => {});
  };
  await expect
    .poll(
      async () => {
        await press('mc-aftermath-comic [data-stop="next"]');
        if (await page.locator(tag).isVisible()) return true;
        for (const seat of [1, 2]) await press(`[data-stop^="pick:${seat}:"], [data-stop="decline:${seat}"]`);
        await press('mc-aftermath-bar [data-stop="commit"]');
        return page.locator(tag).isVisible();
      },
      { timeout: 120_000, intervals: [700] },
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

/**
 * `scrolls`: the page is one that scrolls to its moment (a phone's Aftermath and Finale), and a moment taller than the view
 * is read by scrolling; elsewhere all of it shows as the page opens.
 */
async function expectStandingClear(page: Page, tag: string, scrolls: boolean): Promise<void> {
  const moment = page.locator(tag);
  await expect(moment).toBeVisible({ timeout: 60_000 });
  await settle(page, { quietMs: 400, maxMs: 3000 });
  const view = page.viewportSize()!;
  let box = (await moment.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(await coveredControls(page, tag)).toEqual([]);
  if (scrolls) {
    // The wheel, as a player would: a box that cannot be scrolled stays where it is.
    await page.mouse.move(view.width / 2, view.height / 2);
    for (let turn = 0; turn < 20 && box.y + box.height > view.height; turn++) {
      await page.mouse.wheel(0, Math.min(200, box.y + box.height - view.height + 8));
      await settle(page, { quietMs: 200, maxMs: 1200 });
      box = (await moment.boundingBox())!;
    }
    // Its foot is on screen; its head too, unless it is taller than the view.
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    if (box.height <= view.height) expect(box.y).toBeGreaterThanOrEqual(0);
    expect(await coveredControls(page, tag)).toEqual([]);
  } else {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  }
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
  { name: "the Aftermath's web", seed: "seedSmWon", scene: "CampaignAftermath", tag: "mc-moment-web" },
  { name: "the Aftermath's front page", seed: "seedFneWon", scene: "CampaignAftermath", tag: "mc-moment-front-page" },
  { name: "the Aftermath's shards", seed: "seedAoaWon", scene: "CampaignAftermath", tag: "mc-moment-shards" },
  { name: "the Finale's front page", seed: "finishedFne", scene: "CampaignFinale", tag: "mc-moment-front-page" },
] as const) {
  test(`${name} stands in the page, covers no control and is still`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const errors = await openCampaignPage(page, seed, scene);
    if (scene === "CampaignAftermath") await toTheLog(page, tag);
    await expectStandingClear(page, tag, info.project.name === "phone" && scene !== "CampaignBriefing");
    await page.screenshot({ path: info.outputPath(`${tag}.png`) });
    if (tag === "mc-moment-photograph") await expect(page.locator(`${tag} .scratch`)).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}
