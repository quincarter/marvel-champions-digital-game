import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepDrag, keepLayoutIn, pickBehind } from "./layout-helpers.js";
import { countBuilds, pointer, type At } from "./scroll-press.js";

/** Pulling a card up out of the hand to play it (issue #1800). Each layout's own specs call these with its name. */

/** The cards of the `hand-drag` fixture (`store/dev-hand-drag-game.ts`). */
const HAWKEYE = "01066";
const INSPIRED = "01074";
const GET_READY = "01069";
const MOCKINGBIRD = "01083";
const CRISIS_INTERDICTION = "01012";

interface Pull {
  readonly source: string;
  readonly over: string | null;
  readonly words: { readonly allowed: boolean; readonly title: string; readonly lines: readonly string[] };
  readonly targets: readonly { readonly id: string }[];
}

interface Payment {
  readonly command: unknown;
  readonly sources: readonly { readonly instanceId: string | null; readonly spent: boolean }[];
}

interface Hook {
  handDrag(): Pull | null;
  paymentView(): Payment | null;
  selectionKind(): string;
  hitRect(id: string): Rect | null;
}

type Size = { readonly width: number; readonly height: number };

const pullOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug.handDrag());
const paymentOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug.paymentView());
const selectionOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug.selectionKind());

/** Everything a drag that comes to nothing must leave alone. */
const cast = (page: Page) =>
  gameFacts<{ hand: string[]; discard: string[]; inPlay: string[]; ids: Record<string, string>; on: string[] }>(
    page,
    `(s) => {
      const g = s.game, me = g.players[0];
      const mine = [...me.hand, ...me.discard, ...me.playArea];
      const hawkeye = me.playArea.find((id) => g.instances[id].cardId === "${HAWKEYE}");
      return {
        hand: [...me.hand],
        discard: [...me.discard],
        inPlay: [...me.playArea],
        ids: Object.fromEntries(mine.map((id) => [g.instances[id].cardId, id])),
        on: [...g.instances[hawkeye].attachments],
      };
    }`,
  );

/** Where a hand card is taken hold of: high on its left, which no neighbor and no screen's edge covers. */
const grip = async (page: Page, id: string): Promise<At> => {
  const rect = await focusRect(page, `card:${id}`);
  if (!rect) throw new Error(`no ${id} in the hand`);
  return { x: rect.x + rect.width * 0.3, y: rect.y + Math.min(rect.height * 0.3, 60) };
};

const middle = async (page: Page, id: string): Promise<At> => {
  const rect = await focusRect(page, `card:${id}`);
  if (!rect) throw new Error(`no ${id} on the table`);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.45 };
};

async function open(page: Page, layout: string, size: Size, on: boolean | null = true) {
  if (on !== null) await keepDrag(page, "dragFromHand", on);
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=hand-drag&tableLayouts=test", { landing: "Board" });
  await waitFor(async () => ((await cast(page).catch(() => null))?.hand.length === 6 ? true : null), "the second hand");
  await waitFor(async () => ((await selectionOf(page)) === "idle" ? true : null), "the turn");
  await settle(page);
  return cast(page);
}

/** Presses a hand card, pulls it straight up out of the hand, and moves over `to`. */
async function puller(page: Page, touch: boolean, size: Size) {
  const press = await pointer(page, touch);
  /** Over the table and no card of it that takes one. */
  const table: At = { x: size.width / 2, y: size.height * 0.3 };
  const pull = async (id: string, to: At = table) => {
    const at = await grip(page, id);
    await press.down(at);
    for (const up of [8, 20, 50]) await press.move({ x: at.x + up / 10, y: at.y - up });
    await press.move(to);
    await page.waitForTimeout(60);
    return at;
  };
  return { press, pull };
}

/** A whole turn of cards pulled out of the hand: put back every way there is, one that can't be played, then two that can. */
export async function pullsATurn(page: Page, layout: string, size: Size, touch: boolean): Promise<void> {
  const errors = trackPageErrors(page);
  const start = await open(page, layout, size);
  const { ids } = start;
  const { press, pull } = await puller(page, touch, size);
  const unchanged = async (why: string) => {
    expect(await pullOf(page), why).toBeNull();
    expect(await cast(page), why).toEqual(start);
    expect(await selectionOf(page), why).toBe("idle");
  };

  // Held over the table it says what letting go does; moving it about draws no table.
  const from = await pull(ids[MOCKINGBIRD]!);
  expect(await pullOf(page)).toMatchObject({
    source: ids[MOCKINGBIRD],
    words: { allowed: true, title: "Play Mockingbird" },
  });
  await settle(page);
  await page.waitForTimeout(400);
  await countBuilds(page);
  for (const x of [0.3, 0.6, 0.4]) {
    await press.move({ x: size.width * x, y: size.height * 0.35 });
    await page.waitForTimeout(40);
  }
  expect(await page.evaluate(() => (window as unknown as { __builds: number }).__builds)).toBe(0);
  // Put back where it came from.
  await press.move(from);
  await press.up();
  await page.waitForTimeout(300);
  await unchanged("let go over the hand");

  // Let go over the bar above the table, or outside the window: a card that costs nothing is not spent.
  await pull(ids[GET_READY]!, { x: size.width / 2, y: 3 });
  expect((await pullOf(page))!.words).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  await unchanged("let go over the top bar");
  if (!touch) {
    await pull(ids[GET_READY]!);
    await press.move({ x: size.width / 2, y: -40 });
    await press.up();
    await page.waitForTimeout(300);
    await unchanged("let go outside the window");
  }

  // Escape lets go too, and is not Pause then.
  await pull(ids[MOCKINGBIRD]!);
  await page.keyboard.press("Escape");
  expect(await pullOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  await unchanged("Escape");
  expect(await activeScenes(page)).toContain("Board");
  expect((await activeScenes(page)).filter((scene) => /Overlay|Pause/.test(scene))).toEqual([]);

  // And a second finger, or a window that is left.
  await pull(ids[MOCKINGBIRD]!);
  if (touch) await press.second({ x: 40, y: 40 });
  else await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  expect(await pullOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  await unchanged("a second finger, or a window that is left");

  // A card that cannot be played says why, and goes back.
  await pull(ids[CRISIS_INTERDICTION]!);
  const barred = (await pullOf(page))!.words;
  expect(barred.allowed).toBe(false);
  expect(barred.lines.join(" ")).toContain("hero form");
  await press.up();
  await page.waitForTimeout(300);
  await unchanged("a card that cannot be played");

  // One with a price asks for it where it always does, and Cancel spends nothing.
  await pull(ids[MOCKINGBIRD]!);
  await press.up();
  await waitFor(() => paymentOf(page), "the payment");
  await settle(page);
  // The card is back in the hand, not where it was let go.
  const back = await page.evaluate(
    (id) => (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug.hitRect(id),
    ids[MOCKINGBIRD]!,
  );
  expect(back!.y + back!.height / 2).toBeGreaterThan(size.height * 0.5);
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await selectionOf(page)) === "idle" ? true : null), "the payment to close");
  await settle(page);
  await unchanged("a payment that was cancelled");

  // An upgrade lights the cards it can go on, and goes on the one it is dropped on.
  const hawkeye = ids[HAWKEYE]!;
  await pull(ids[INSPIRED]!, await middle(page, hawkeye));
  const onto = (await pullOf(page))!;
  expect(onto).toMatchObject({ over: hawkeye, words: { allowed: true, title: "Play on Hawkeye" } });
  expect(onto.targets).toHaveLength(2);
  await press.up();
  await waitFor(() => paymentOf(page), "the upgrade's payment");
  await settle(page);
  // The one card in hand with no play now, so nothing warns about spending it.
  const paid = await grip(page, ids[CRISIS_INTERDICTION]!);
  await press.down(paid);
  await press.up();
  await waitFor(async () => ((await paymentOf(page))?.command ? true : null), "the cost to be met");
  await settle(page);
  const pay = (await focusRect(page, "payment:pay"))!;
  await press.down({ x: pay.x + pay.width / 2, y: pay.y + pay.height / 2 });
  await press.up();
  await waitFor(async () => ((await cast(page)).on.includes(ids[INSPIRED]!) ? true : null), "Inspired on Hawkeye");
  await settle(page);

  // A free one is played at once.
  await pull(ids[GET_READY]!);
  await press.up();
  await waitFor(
    async () => (!(await cast(page)).hand.includes(ids[GET_READY]!) ? true : null),
    "Get Ready to be played",
  );
  expect(errors).toEqual([]);
}

/** What a press on a hand card did before still does it: a tap, a hold, and (`scrolls`) a swipe along the hand. */
export async function pressesStay(page: Page, layout: string, size: Size, scrolls: boolean): Promise<void> {
  const start = await open(page, layout, size);
  const id = start.ids[GET_READY]!;
  const press = await pointer(page, true);

  const at = await grip(page, id);
  await press.down(at);
  for (const along of [10, 30, 60, 90]) await press.move({ x: at.x - along, y: at.y - along / 10 });
  expect(await pullOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(500);
  expect(await cast(page)).toEqual(start);
  expect(await selectionOf(page)).toBe("idle");
  if (scrolls) expect((await grip(page, id)).x).toBeLessThan(at.x - 40);

  // Held still, a card is looked at; moving on from there pulls nothing out.
  const held = await grip(page, start.ids[MOCKINGBIRD]!);
  await press.down(held);
  await page.waitForTimeout(650);
  await press.move({ x: held.x, y: held.y - 120 });
  expect(await pullOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  expect(await cast(page)).toEqual(start);
}

/** The table changes layout under a drag: the card goes back, and letting go then plays nothing. */
export async function pullEndsWithTheLayout(page: Page, layout: string): Promise<void> {
  const size = { width: 1440, height: 900 };
  const start = await open(page, layout, size);
  const { press, pull } = await puller(page, false, size);
  await pull(start.ids[MOCKINGBIRD]!);
  expect(await pullOf(page)).not.toBeNull();
  await pickBehind(page, "dev-mirror");
  await waitFor(async () => ((await pullOf(page)) === null ? true : null), "the card to go back");
  await press.up();
  await settle(page);
  expect(await cast(page)).toEqual(start);
  expect(await selectionOf(page)).toBe("idle");
}

/** Switched off, or (`on` null) as a phone starts: a card pulled up out of the hand stays in it. */
export async function pullsNothing(
  page: Page,
  layout: string,
  size: Size,
  touch: boolean,
  on: false | null,
): Promise<void> {
  const start = await open(page, layout, size, on);
  const { press, pull } = await puller(page, touch, size);
  await pull(start.ids[GET_READY]!);
  expect(await pullOf(page)).toBeNull();
  await press.up();
  await page.waitForTimeout(300);
  expect(await cast(page)).toEqual(start);
  expect(await selectionOf(page)).toBe("idle");
}
