import { expect, type Page } from "@playwright/test";
import { activeScenes, isSceneUp, settle, trackPageErrors, waitFor, waitForText } from "../helpers.js";
import { installPad, PAD, padTap } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * The mulligan's yellow box on a table of loose cards (#659): its answers, its small Guide and Setup log buttons, and
 * the cards picked for discard. What every layout with a table of its own must do; each takes the layout's id.
 */

interface Debug {
  __mcSetupDealDebug: {
    table(): { motion: string | null } | null;
    rects(): [string, Rect][];
    selected(): string[];
    focus(): string | null;
  };
}

const selected = (page: Page) =>
  page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.selected()) as Promise<string[]>;
const focused = (page: Page) =>
  page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.focus() ?? "") as Promise<string>;
const rects = async (page: Page) =>
  new Map(await page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.rects()));
const hand = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
const pending = (page: Page) =>
  gameFacts<string>(page, "(s) => s.game.pendingChoice.prompt.kind + ' ' + s.game.pendingChoice.choiceId");

async function open(page: Page, layout: string): Promise<void> {
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=setup-deal&unlock=all&scenario=rhino&deck=core-spider-man-justice&seed=7", {
    landing: "SetupDeal",
  });
  await waitForText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 60_000 });
  await waitFor(
    async () =>
      (await page.evaluate(() => (window as unknown as Debug).__mcSetupDealDebug.table()?.motion ?? null)) === null
        ? true
        : null,
    "nothing on the move",
    30_000,
  );
  await settle(page);
}

/** The wait after a mulligan that drew (#1827): Continue stands in the box, and the Board is not up before it. */
async function newHandWaits(page: Page): Promise<void> {
  await waitFor(async () => ((await rects(page)).has("continue") ? true : null), "Continue is up", 30_000);
  // Past the time a press does not count yet, and past any hand-over that had been started.
  await page.waitForTimeout(700);
  expect(await isSceneUp(page, "Board")).toBe(false);
}

const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

const press = async (page: Page, key: string, touch: boolean): Promise<void> => {
  const at = centre((await rects(page)).get(key)!);
  if (touch) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await settle(page);
};

const firstTurn = async (page: Page): Promise<void> => {
  await waitFor(async () => ((await isSceneUp(page, "Board")) ? true : null), "the first turn", 30_000);
  await settle(page);
};

/** The box's buttons, the two small ones in it, and a mulligan of two cards, all by press. */
export async function mulliganByPress(page: Page, layout: string, touch: boolean): Promise<void> {
  const errors = trackPageErrors(page);
  await open(page, layout);
  // RRG v1.8 Appendix II step 15: they are not shuffled back in, which every size says before the answer.
  await waitForText(page, "The discards stay in your discard pile", { sceneKey: "SetupDeal" });
  const cards = await hand(page);
  const placed = await rects(page);
  const keep = placed.get("decline")!;
  const swap = placed.get("confirm")!;
  for (const small of [placed.get("guide")!, placed.get("log")!]) {
    expect(small.width * small.height, "clearly secondary").toBeLessThan((keep.width * keep.height) / 2);
  }
  for (const id of cards) {
    const card = placed.get(`option:${id}`)!;
    expect(card.y + card.height, "clear of the answers").toBeLessThanOrEqual(swap.y);
    // A phone's card is still large enough to read.
    if (touch) expect(card.width).toBeGreaterThanOrEqual(95);
  }

  // Not to be pressed with nothing picked.
  const asked = await pending(page);
  expect(asked).toContain("mulligan");
  await press(page, "confirm", touch);
  await page.waitForTimeout(400);
  expect(await isSceneUp(page, "Board")).toBe(false);
  expect(await pending(page), "still the same question").toEqual(asked);

  await press(page, "guide", touch);
  await waitFor(
    async () => ((await activeScenes(page)).includes("MissionGuideOverlay") ? true : null),
    "the guide opens",
  );
  await page.keyboard.press("Escape");
  await waitFor(
    async () => (!(await activeScenes(page)).includes("MissionGuideOverlay") ? true : null),
    "the guide shuts",
  );
  await settle(page);
  await press(page, "log", touch);
  await waitForText(page, "Close", { sceneKey: "SetupDeal" });
  await press(page, "log", touch);

  const thrown = [cards[1]!, cards[3]!];
  for (const id of thrown) await press(page, `option:${id}`, touch);
  expect(await selected(page)).toEqual(thrown);
  await waitForText(page, "Mulligan 2", { sceneKey: "SetupDeal" });
  await press(page, "confirm", touch);
  await newHandWaits(page);
  await press(page, "continue", touch);
  await firstTurn(page);
  const after = await hand(page);
  expect(after).toHaveLength(cards.length);
  for (const id of thrown) expect(after).not.toContain(id);
  expect(errors).toEqual([]);
}

/** The same by controller alone: the small buttons are reached from Mulligan, and the focus comes back to the cards. */
export async function mulliganByPad(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await installPad(page);
  await open(page, layout);
  const cards = await hand(page);
  const walk = async (button: number, key: string): Promise<void> => {
    for (let i = 0; i < 12 && (await focused(page)) !== key; i++) await padTap(page, button);
    expect(await focused(page)).toBe(key);
  };
  const placed = await rects(page);
  const top = (key: string): number => placed.get(key)!.y;
  const rows = [...new Set(cards.map((id) => top(`option:${id}`)))].sort((a, b) => a - b);
  expect(rows, "a hand in two rows").toHaveLength(2);
  await padTap(page, PAD.right);
  expect(top(await focused(page))).toBe(rows[0]);
  // Down is the row below, not past it to the answers.
  await padTap(page, PAD.down);
  const second = await focused(page);
  expect(second).toContain("option:");
  expect(top(second)).toBe(rows[1]);
  await padTap(page, PAD.a);
  const picked = await selected(page);
  expect(picked).toEqual([second.slice("option:".length)]);
  // From the last row it is the nearer answer, and Up comes back to the card.
  await padTap(page, PAD.down);
  expect(["decline", "confirm"]).toContain(await focused(page));
  if ((await focused(page)) === "decline") {
    await padTap(page, PAD.up);
    expect(await focused(page)).toBe(second);
    await padTap(page, PAD.down);
  }
  await walk(PAD.right, "confirm");
  await padTap(page, PAD.up);
  expect(await focused(page)).toBe("log");
  await padTap(page, PAD.left);
  expect(await focused(page)).toBe("guide");
  await padTap(page, PAD.down);
  expect(await focused(page)).toBe("confirm");
  await padTap(page, PAD.a);
  await newHandWaits(page);
  expect(await focused(page), "the ring is left on Continue").toBe("continue");
  await padTap(page, PAD.a);
  await firstTurn(page);
  const after = await hand(page);
  expect(after).toHaveLength(cards.length);
  expect(after).not.toContain(picked[0]);
  expect(errors).toEqual([]);
}

/** A swipe that starts on a card and lifts over an answer answers nothing. */
export async function swipeAnswersNothing(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await open(page, layout);
  const cards = await hand(page);
  const placed = await rects(page);
  const from = centre(placed.get(`option:${cards[0]!}`)!);
  const cdp = await page.context().newCDPSession(page);
  for (const key of ["decline", "log"]) {
    const to = centre(placed.get(key)!);
    const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
  }
  await page.waitForTimeout(600);
  expect(await isSceneUp(page, "Board")).toBe(false);
  expect(await selected(page)).toEqual([]);
  expect(await activeScenes(page)).toContain("SetupDeal");
  expect(errors).toEqual([]);
}
