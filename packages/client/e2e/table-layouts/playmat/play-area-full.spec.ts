import { expect, test, type CDPSession, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  focusRect,
  isSceneUp,
  pressAt,
  pressKey,
  settle,
  tapAt,
  trackPageErrors,
  waitFor,
  waitForText,
} from "../../helpers.js";
import { gameFacts, hook, openApp, type Rect } from "../../wave6-helpers-b.js";
import { teamUpGone } from "../layout-helpers.js";
import { stops } from "../shared.js";
import { cardRect, centre, expectOnScreen, keepLayout, laidOut } from "./helpers.js";

/**
 * Twenty-five cards in play on the two mats (#659): every one can be got at, and a finger that swipes across them never
 * presses what it lifts over.
 */

const SHEET = "PlaySheetOverlay";

async function openFull(page: Page, enemies: boolean): Promise<void> {
  await keepLayout(page);
  const query = `screen=board&unlock=all&fixture=play-area-full&cards=25${enemies ? "&enemies=1" : ""}`;
  await openApp(page, query, { landing: "Board" });
  await laidOut(page);
  // War Machine beside Iron Man: the Team-Up's picture comes up over the table first, and closes by itself.
  await teamUpGone(page);
  await settle(page);
}

const inPlay = (page: Page) =>
  gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type !== 'minion')",
  );

const groups = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][] } }).__mcBoardDebug
      .allFocusRects()
      .map(([key]) => key)
      .filter((key) => key.startsWith("playGroup:")),
  );

const sheetIs = (page: Page, up: boolean) =>
  waitFor(async () => ((await isSceneUp(page, SHEET)) === up ? true : null), `the sheet ${up ? "open" : "closed"}`);

const shownInSheet = async (page: Page) =>
  (await hook<{ id: string; rect: Rect }[]>(page, "__mcPlaySheetDebug", "cards")) ?? [];

const scrollY = async (page: Page) => (await hook<number>(page, "__mcPlaySheetDebug", "scrollY"))!;

for (const size of [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
]) {
  test(`all 25 cards are reached from any group at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page, false);
    const cards = await inPlay(page);
    expect(cards).toHaveLength(25);
    const headings = await groups(page);
    expect(headings.sort()).toEqual(["playGroup:ally", "playGroup:support", "playGroup:upgrade"]);

    for (const heading of headings) {
      const at = centre((await focusRect(page, heading))!);
      await pressAt(page, at.x, at.y);
      await sheetIs(page, true);
      await settle(page);
      const all = await hook<string[]>(page, "__mcPlaySheetDebug", "all");
      expect([...all!].sort(), `the list opened from ${heading}`).toEqual([...cards].sort());

      // Every card of the list comes into view under the wheel: from the top, then a screen at a time to the foot.
      const list = (await hook<Rect>(page, "__mcPlaySheetDebug", "list"))!;
      await page.mouse.move(list.x + list.width / 2, list.y + list.height / 2);
      await page.mouse.wheel(0, -100_000);
      await waitFor(async () => ((await scrollY(page)) === 0 ? true : null), "the list at its top");
      const seen = new Set<string>();
      for (;;) {
        await settle(page);
        for (const { id, rect } of await shownInSheet(page)) {
          expectOnScreen(page, { ...rect, y: Math.max(rect.y, list.y), height: 1 }, `card ${id} in the list`);
          seen.add(id);
        }
        const before = await scrollY(page);
        await page.mouse.wheel(0, list.height / 2);
        await settle(page);
        if ((await scrollY(page)) === before) break;
      }
      expect([...seen].sort()).toEqual([...cards].sort());
      await pressKey(page, "Escape");
      await sheetIs(page, false);
      await settle(page);
    }
    expect(errors).toEqual([]);
  });

  test(`minions and side schemes stay on screen beside them at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page, true);
    const others = await gameFacts<string[]>(
      page,
      "(s) => [...s.game.villainArea, ...s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')]",
    );
    expect(others).toHaveLength(7);
    for (const id of others) expectOnScreen(page, await cardRect(page, id), `enemy card ${id}`);
    expect((await groups(page)).length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}

/** A real finger: down at `from`, across in ten steps, lifted at `to`. */
async function swipe(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const at = (part: number) => [{ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 10) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.describe("with a finger", () => {
  test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });

  test("a swipe over a row, a heading, an upgrade, a support or the list presses nothing where it lifts", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await openFull(page, false);
    const cdp = await page.context().newCDPSession(page);
    const version = () => gameFacts<number>(page, "(s) => s.version");
    const before = await version();
    expect(typeof before).toBe("number");

    const quiet = async (what: string): Promise<void> => {
      // Longer than a press takes to open what it opens.
      await page.waitForTimeout(700);
      const scenes = await activeScenes(page);
      for (const opened of [SHEET, "InspectOverlay", "ChoiceOverlay", "EndTurnConfirmOverlay", "PauseOverlay"])
        expect(scenes, `${what} opened ${opened}`).not.toContain(opened);
      expect(await focusRect(page, "cancel"), `${what} started a payment or a pick`).toBeNull();
      expect(await version(), `${what} made a move`).toBe(before);
    };

    const allies = await gameFacts<string[]>(
      page,
      "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'ally')",
    );
    const row = await Promise.all(allies.map(async (id) => centre(await cardRect(page, id))));
    row.sort((a, b) => a.x - b.x);
    const stop = async (key: string) => centre((await focusRect(page, key))!);
    const [allyHead, upgrades, supports, endTurn] = [
      await stop("playGroup:ally"),
      await stop("playGroup:upgrade"),
      await stop("playGroup:support"),
      await stop("basic:endTurn"),
    ];
    // The middle of the widest card of a kind on the table, which lies inside its group. A heading's stop is as wide
    // as its words only, so a group runs from where its heading begins to where the next one does, and downward.
    const headOf = async (group: "upgrade" | "support") => (await focusRect(page, `playGroup:${group}`))!;
    const supportsFrom = (await headOf("support")).x;
    const cardIn = async (group: "upgrade" | "support") => {
      const ids = await gameFacts<string[]>(
        page,
        `(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === '${group}')`,
      );
      const lying = (await stops(page)).filter(([key]) => ids.some((id) => key === `card:${id}`));
      const at = centre(lying.map(([, rect]) => rect).sort((a, b) => b.width - a.width)[0]!);
      const head = await headOf(group);
      expect(at.x, `the ${group} within its group`).toBeGreaterThanOrEqual(head.x);
      if (group === "upgrade") expect(at.x, "the upgrade short of the supports").toBeLessThan(supportsFrom);
      expect(at.y, `the ${group} under its heading`).toBeGreaterThan(head.y + head.height);
      return at;
    };
    const [upgrade, support] = [await cardIn("upgrade"), await cardIn("support")];

    await swipe(cdp, row[0]!, row.at(-1)!);
    await quiet("a swipe along the allies");
    await swipe(cdp, row.at(-1)!, allyHead);
    await quiet("a swipe lifting on a heading");
    await swipe(cdp, allyHead, row[1]!);
    await quiet("a swipe from a heading onto a card");
    await swipe(cdp, upgrade, supports);
    await quiet("a swipe from an upgrade onto a heading");
    await swipe(cdp, row[1]!, upgrade);
    await quiet("a swipe lifting on an upgrade");
    await swipe(cdp, row[1]!, support);
    await quiet("a swipe lifting on a support");
    await swipe(cdp, support, endTurn);
    await quiet("a swipe from a support lifting on End turn");

    // The same finger, not moved, does press: the swipes above reached controls that work.
    await tapAt(page, upgrades.x, upgrades.y);
    await sheetIs(page, true);
    await settle(page);

    const list = (await hook<Rect>(page, "__mcPlaySheetDebug", "list"))!;
    const [close] = await waitForText(page, "Close", { sceneKey: SHEET });
    const middle = { x: list.x + list.width / 2, y: list.y + list.height * 0.7 };
    const offset = await scrollY(page);
    await swipe(cdp, middle, { x: middle.x, y: list.y + 40 });
    await page.waitForTimeout(700);
    expect(await scrollY(page), "the swipe scrolls the list").not.toBe(offset);
    expect(await activeScenes(page), "lifting on a card of the list").not.toContain("InspectOverlay");

    await swipe(cdp, middle, { x: close!.x, y: close!.y });
    await page.waitForTimeout(700);
    expect(await activeScenes(page), "lifting on Close").toContain(SHEET);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");
    expect(await version()).toBe(before);

    // And Close does close under a tap.
    const [still] = await findText(page, "Close", SHEET);
    await tapAt(page, still!.x, still!.y);
    await sheetIs(page, false);
    expect(errors).toEqual([]);
  });
});
