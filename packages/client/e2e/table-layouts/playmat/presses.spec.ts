import { expect, test, type CDPSession, type Page } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  focusRect,
  pressKey,
  pressUntil,
  settle,
  trackPageErrors,
  waitFor,
  warnedInBox,
} from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { cardRect, cast, centre, keepLayout, laidOut } from "./helpers.js";
import { fannedOut } from "../shared.js";

/**
 * Presses that are no press, on the two mats (#659): a touch the system cancels, a finger that swipes away and comes
 * back, and a swipe that starts or lifts on a control.
 */

test.use({ hasTouch: true });

type Point = { x: number; y: number };

const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", at?: Point) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });

/** A finger down at the first point, through the others, then lifted or taken by the system. */
async function finger(
  cdp: CDPSession,
  path: readonly Point[],
  end: "touchEnd" | "touchCancel" = "touchEnd",
  steps = 5,
) {
  await touch(cdp, "touchStart", path[0]);
  for (let at = 1; at < path.length; at++) {
    const from = path[at - 1]!;
    const to = path[at]!;
    for (let step = 1; step <= steps; step++)
      await touch(cdp, "touchMove", {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      });
  }
  await touch(cdp, end);
}

const overlays = async (page: Page) =>
  (await activeScenes(page)).filter((key) =>
    ["EndTurnConfirmOverlay", "TableViewOverlay", "PlaySheetOverlay", "InspectOverlay", "TeamUpInfoOverlay"].includes(
      key,
    ),
  );

/** Nothing opened, after the table has had its time to answer. */
async function quiet(page: Page, after: string): Promise<void> {
  await settle(page);
  await page.waitForTimeout(400);
  expect(await overlays(page), after).toEqual([]);
  expect(await warnedInBox(page), after).toBe(false);
  await fannedOut(page, null);
}

const opens = (page: Page, key: string) =>
  waitFor(async () => ((await activeScenes(page)).includes(key) ? true : null), `${key} opens`);

/** A game with 25 cards in play and four minions, the Team-Up's picture come and gone. */
async function openFull(page: Page): Promise<CDPSession> {
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
  await laidOut(page);
  await teamUpGone(page);
  await settle(page);
  return page.context().newCDPSession(page);
}

const spot = async (page: Page, key: string) => centre((await waitFor(() => focusRect(page, key), key))!);

test("a touch the system cancels presses nothing", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const cdp = await openFull(page);
  // A button, a heading and a plain zone's tap each hear their own release.
  for (const key of ["basic:endTurn", "tableView", "playGroup:upgrade"]) {
    await finger(cdp, [await spot(page, key)], "touchCancel");
    await quiet(page, `a cancelled touch on ${key}`);
  }
  // The same finger, lifted, does press.
  await finger(cdp, [await spot(page, "basic:endTurn")]);
  await waitFor(async () => (await warnedInBox(page)) || null, "the yellow box asks about the turn");
  expect(errors).toEqual([]);
});

test("a finger that swipes away and comes back presses nothing", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const cdp = await openFull(page);
  const villain = centre(await cardRect(page, (await cast(page)).villain));
  for (const [what, at] of [
    ["End turn", await spot(page, "basic:endTurn")],
    ["a heading", await spot(page, "playGroup:ally")],
    ["the villain", villain],
  ] as const) {
    // One move each way: a slower finger could be home again as the hold timer fires, which is a long press.
    await finger(cdp, [at, { x: at.x - 60, y: at.y }, at], "touchEnd", 1);
    await quiet(page, `out and back on ${what}`);
    await finger(cdp, [at, { x: at.x, y: at.y - 60 }, at], "touchEnd", 1);
    await quiet(page, `up and back on ${what}`);
  }
  await finger(cdp, [villain]);
  await opens(page, "InspectOverlay");
  expect(errors).toEqual([]);
});

test("a swipe that starts on the Team-Up ring opens nothing; a tap opens it", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const cdp = await openFull(page);
  const rings = await page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { teamUpRings(): Rect[] } }).__mcBoardDebug.teamUpRings(),
  );
  const ring = centre(rings[0]!);
  await finger(cdp, [ring, { x: ring.x + 200, y: ring.y }]);
  await quiet(page, "a swipe from the ring");
  await finger(cdp, [ring]);
  await opens(page, "TeamUpInfoOverlay");
  expect(errors).toEqual([]);
});

/** The support in front of its stack: the widest of them on the table. */
async function topSupport(page: Page): Promise<string> {
  const ids = await gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'support')",
  );
  const rects = await Promise.all(ids.map(async (id) => [id, (await cardRect(page, id)).width] as const));
  return rects.sort(([, a], [, b]) => b - a)[0]![0];
}

test("a swipe along the minions or the open log presses nothing where it lifts", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const cdp = await openFull(page);
  const ticker = await page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { logTickerRect(): Rect } }).__mcBoardDebug.logTickerRect(),
  );
  await finger(cdp, [centre(ticker)]);
  const log = await waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { logRect(): Rect | null } }).__mcBoardDebug.logRect(),
      ),
    "the log opens",
  );
  await settle(page);
  const inLog = { x: log.x + log.width / 2, y: log.y + log.height * 0.7 };
  const endTurn = await spot(page, "basic:endTurn");
  await finger(cdp, [inLog, { x: inLog.x, y: log.y + 60 }]);
  await finger(cdp, [inLog, endTurn]);
  await quiet(page, "swipes from the log");

  // The log narrows the table: the four minions still lie side by side or over each other, and the supports are a stack.
  const minions = async () =>
    page.evaluate(() =>
      (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug.allFocusRects(),
    );
  const villainId = (await cast(page)).villain;
  const villain = await cardRect(page, villainId);
  const rightOfVillain = (await minions())
    .filter(([key, rect]) => key.startsWith("card:") && rect.x > villain.x + villain.width && rect.y < villain.y + 100)
    .sort(([, a], [, b]) => a.x - b.x);
  const [, first] = rightOfVillain[0]!;
  const before = JSON.stringify(await minions());
  await finger(cdp, [centre(first), { x: centre(first).x - 90, y: centre(first).y }]);
  await quiet(page, "a swipe along the minions");
  const support = centre(await cardRect(page, await topSupport(page)));
  await finger(cdp, [support, { x: support.x - 80, y: support.y }]);
  await quiet(page, "a swipe along the supports");
  expect(JSON.stringify(await minions()), "the swipe brought another support forward").not.toBe(before);
  await finger(cdp, [centre(rightOfVillain[1]![1]), endTurn]);
  await quiet(page, "a swipe from a minion onto End turn");
  expect(errors).toEqual([]);
});

test("a swipe that lifts on a tip leaves it up", async ({ page }) => {
  test.setTimeout(180_000);
  await keepLayout(page);
  // As `tips.spec.ts`: full guidance, and one harmless action raises the tip.
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-guide",
      JSON.stringify({
        version: 1,
        level: "full",
        chooserSeen: true,
        tutorial: { lessonsDone: [], finished: false, skipped: false },
        aspectLessonsDone: [],
        silencedWarnings: [],
        seenTips: [],
      }),
    ),
  );
  await openApp(page, "screen=board&fixture=tips", { landing: "Board", quiet: false });
  await laidOut(page);
  // The fixture can land in the villain phase's replay: it is closed first.
  for (let i = 0; i < 20 && (await activeScenes(page)).includes("VillainPhaseOverlay"); i++) {
    await pressKey(page, "Escape");
    await settle(page);
  }
  const cdp = await page.context().newCDPSession(page);
  const tip = () =>
    page.evaluate(() =>
      (window as unknown as { __mcBoardDebug: { tipDisplayed(): string | null } }).__mcBoardDebug.tipDisplayed(),
    );
  await pressUntil(page, () => clickFocus(page, "basic:changeForm"), tip, "one action raises a tip");
  await settle(page);
  const shown = await tip();
  // It waits for the hero's card to finish turning over.
  const controls = await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoardDebug: { tipRects(): { focusables: Rect[] } | null } }
          ).__mcBoardDebug.tipRects()?.focusables ?? null,
      ),
    "the tip on the table",
  );
  const { width, height } = page.viewportSize()!;
  for (const rect of controls) {
    await finger(cdp, [{ x: width / 2, y: height / 2 }, centre(rect)]);
    await settle(page);
    expect(await tip(), "the tip is still up").toBe(shown);
    await quiet(page, "a swipe lifting on a tip's control");
  }
  // The same controls do answer a finger that stays on them: the last is the tip's way out.
  await finger(cdp, [centre(controls.at(-1)!)]);
  await expect.poll(tip).not.toBe(shown);
});

/** The warning was centred on the whole window, so the mission card (a page over the canvas) cut its right side off. */
test("a loss warning keeps clear of the mission card", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  // Banter would hold the mission card back behind the battle's story.
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, battleBanter: false })),
  );
  await keepLayout(page);
  await openApp(page, "screen=board&fixture=museum", { landing: "Board" });
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as any;
    const { store } = appSession();
    // Both heroes keep their opening hands.
    for (let i = 0; i < 6 && store.state.legal?.actions.kind === "choice"; i++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
    }
  });
  const mission = page.locator("mc-mission-card");
  await mission.waitFor({ state: "attached" });
  const card = (await waitFor(() => mission.boundingBox(), "the mission card on screen"))!;
  await settle(page);
  await page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { lossWarning(): number } }).__mcBoardDebug.lossWarning(),
  );
  // The warning takes a tap anywhere on it: its zone is the one wide one under the title bar.
  const warning = await waitFor(
    () =>
      page.evaluate(() => {
        const board = (window as any).__mcGame.scene.getScene("Board");
        const zone = board.children.list.find(
          (each: any) =>
            each.type === "Zone" &&
            each.input &&
            each.y < 80 &&
            each.width > 300 &&
            each.width <= 680 &&
            each.height > 100 &&
            each.height < 400,
        );
        return zone ? { left: zone.x, right: zone.x + zone.width } : null;
      }),
    "the warning",
  );
  expect(warning!.right).toBeLessThanOrEqual(card.x);
  expect(errors).toEqual([]);
});
