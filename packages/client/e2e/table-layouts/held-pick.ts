/**
 * A card's own question about the hand on a table of loose cards: a pick among cards in hand and a discard that pays a
 * cost are made from the hand held large, as the end-of-turn discard is (`held-discard.ts`). No sheet covers the table.
 * Each layout's own specs call these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { clickText, focusRect, hasText, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { findVisibleText, gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { cardRect, centre, expectOnScreen, finger } from "./shared.js";
import { openLog, tableLog } from "./table-log.js";

/** A layout's way of opening the app, and its own name for the screenshots. */
export interface Layout {
  readonly keep: (page: Page) => Promise<unknown>;
  readonly name: string;
}

/** A question answers no press for its first moment (`INLINE_ARM_MS`), and the hand takes its moment to come up. */
export const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(600);
};
export const pending = (page: Page) =>
  gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
export const handOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
export const discardOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].discard");
export const offeredOf = (page: Page) =>
  gameFacts<string[]>(page, "(s) => s.game.pendingChoice.options.map((option) => option.ref.instanceId)");

/** A button or stop of the decision, by what a press on it does; null while it cannot be pressed. */
export const stop = (page: Page, key: string) =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);
export const focusedOf = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
  );
export const picked = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcChoiceDebug: { selected(): string[] } }).__mcChoiceDebug.selected());
/** A press on the strip of a card that no neighbor covers. */
export const press = async (page: Page, id: string) => {
  const at = await cardRect(page, id);
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 3);
  await ready(page);
};

const PROMPTS = {
  cards: "chooseCards",
  cost: "chooseCostCards",
  "cost-two": "chooseCostCards",
  research: "chooseCards",
  meditate: "chooseTarget",
  "meditate-twice": "chooseTarget",
  bunker: "chooseTarget",
} as const;

async function open(page: Page, pick: keyof typeof PROMPTS): Promise<void> {
  await openApp(page, `screen=board&unlock=all&fixture=hand-pick&pick=${pick}`, { landing: "Board" });
  const kind = PROMPTS[pick];
  await waitFor(async () => (await pending(page)) === kind, "the question", 60_000);
  await ready(page);
}

export const shot = async (page: Page, layout: string, name: string) => {
  const { width, height } = page.viewportSize()!;
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout}-${name}-${width}x${height}.png` });
};

/** The whole hand in one row, with the asking card's picture, all on screen. */
async function heldUp(page: Page): Promise<{ hand: string[]; offered: string[] }> {
  const hand = await handOf(page);
  const lies = await Promise.all(hand.map((id) => cardRect(page, id)));
  expect(new Set(lies.map(({ y }) => Math.round(y))).size, "one row").toBe(1);
  expect(lies[0]!.width, "large enough to read").toBeGreaterThanOrEqual(64);
  const source = await stop(page, "option:held-source");
  expect(source, "the asking card").not.toBeNull();
  expectOnScreen(page, source!, "the asking card");
  return { hand, offered: await offeredOf(page) };
}

/** George Stacy's pick of an event: the other cards of the hand are greyed and answer nothing. */
function cardsAt(layout: Layout, { width, height }: { width: number; height: number }) {
  test(`a card's own pick is made from the hand held large at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await layout.keep(page);
    await open(page, "cards");
    const { hand, offered } = await heldUp(page);
    const other = hand.find((id) => !offered.includes(id))!;
    expect(await hasText(page, "CAN'T PICK"), "why it cannot be picked, in words").toBe(true);
    // What the pick is for, in the card's own words; a phone held sideways may have no room for them.
    if (height > 500) expect(await hasText(page, "attach 1 event"), "the asking card's text").toBe(true);
    expect(await focusRect(page, "handBack"), "the way back, where the engine allows it").not.toBeNull();
    expect(await stop(page, "confirm"), "the commit button waits for a pick").toBeNull();
    expect(await hasText(page, "1 more to pick"), "what is missing").toBe(true);
    await shot(page, layout.name, "cards");

    await press(page, other);
    expect(await picked(page), "a greyed card is not picked").toEqual([]);
    await press(page, offered[0]!);
    expect(await picked(page)).toEqual([offered[0]]);
    // One pick only: the next press takes its place.
    await press(page, offered[1]!);
    expect(await picked(page)).toEqual([offered[1]]);
    expect(await hasText(page, "Pick 1"), "the button says what it does").toBe(true);
    await shot(page, layout.name, "cards-picked");
    expect(await handOf(page), "nothing moves before Confirm").toEqual(hand);
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    await waitFor(async () => (await pending(page)) === null, "the pick answered");
    expect(await handOf(page)).not.toContain(offered[1]);
    expect(errors).toEqual([]);
  });
}

/** Advanced Suit's Response: a card of the hand pays for it. */
function costAt(layout: Layout, { width, height }: { width: number; height: number }) {
  test(`a discard that pays a cost is picked from the hand held large at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await layout.keep(page);
    await open(page, "cost");
    const { hand, offered } = await heldUp(page);
    expect(offered.length).toBe(hand.length);
    expect(await stop(page, "decline"), "picking none is allowed").not.toBeNull();
    expect(await hasText(page, "from hand"), "the question's whole title, not cut off").toBe(true);
    await shot(page, layout.name, "cost");

    await press(page, hand[0]!);
    expect(await picked(page)).toEqual([hand[0]]);
    await shot(page, layout.name, "cost-picked");
    expect(await handOf(page), "nothing goes before Discard").toEqual(hand);
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    // The Response is offered once for the defeat: the cost paid, no question is left and the turn goes on.
    await waitFor(async () => (await pending(page)) === null, "the cost paid and the turn going on");
    expect(await discardOf(page)).toContain(hand[0]);
    expect(errors).toEqual([]);
  });
}

const CARDS_OF = { research: 1, meditate: 1, bunker: 2 } as const;
const CARD_WORDS = { research: "Choose and discard 1 card", meditate: "discard 1 card", bunker: "from their hand" };

/** An effect's own discard: titled and buttoned as a discard, and sent only once all it takes are picked. */
function discardAt(layout: Layout, pick: keyof typeof CARDS_OF, { width, height }: { width: number; height: number }) {
  test(`an effect's discard (${pick}) is made from the hand held large at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await layout.keep(page);
    await open(page, pick);
    const count = CARDS_OF[pick];
    const { hand } = await heldUp(page);
    expect(await hasText(page, "to discard"), "titled as a discard").toBe(true);
    // The card's own words beside its picture, the part that asks; a phone held sideways has no room for them.
    if (height > 500) expect(await hasText(page, CARD_WORDS[pick]), "the asking card's text").toBe(true);
    expect(await stop(page, "decline"), "some must go").toBeNull();
    await shot(page, layout.name, pick);
    for (let at = 0; at < count; at++) {
      expect(await stop(page, "confirm"), "the commit button waits for every pick").toBeNull();
      await press(page, hand[at]!);
      expect(await picked(page)).toEqual(hand.slice(0, at + 1));
    }
    expect(await hasText(page, `Discard ${count}`)).toBe(true);
    await shot(page, layout.name, `${pick}-picked`);
    expect(await handOf(page), "nothing goes before Discard").toEqual(hand);
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    await waitFor(async () => (await pending(page)) === null, "the discard made");
    expect(await discardOf(page)).toEqual(expect.arrayContaining(hand.slice(0, count)));
    expect(errors).toEqual([]);
  });
}

/** A touch table has no key to look past the row with: the popup's Peek at table, and the pick kept on the way back. */
function peekAt(layout: Layout, { width, height }: { width: number; height: number }) {
  test(`the table is peeked at from the held hand and come back to at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await layout.keep(page);
    await open(page, "cost");
    const hand = await handOf(page);
    await press(page, hand[0]!);
    await clickText(page, "Peek", { until: async () => (await stop(page, "peek-back")) !== null });
    await ready(page);
    await shot(page, layout.name, "peek");
    expect(await pending(page), "peeking answers nothing").toBe("chooseCostCards");
    const back = centre((await stop(page, "peek-back"))!);
    await page.mouse.click(back.x, back.y);
    await waitFor(async () => (await stop(page, "confirm")) !== null, "the question back with its pick");
    await ready(page);
    expect(await picked(page)).toEqual([hand[0]]);
    expect(errors).toEqual([]);
  });
}

export function heldPickPhoneTests(layout: Layout): void {
  discardAt(layout, "research", { width: 375, height: 667 });
  discardAt(layout, "meditate", { width: 412, height: 924 });
  discardAt(layout, "bunker", { width: 667, height: 375 });
  peekAt(layout, { width: 375, height: 667 });
  peekAt(layout, { width: 667, height: 375 });

  for (const size of [
    { width: 375, height: 667 },
    { width: 667, height: 375 },
    { width: 412, height: 924 },
  ]) {
    cardsAt(layout, size);
    costAt(layout, size);
  }

  for (const size of [
    { width: 375, height: 667 },
    { width: 667, height: 375 },
  ])
    swipeAt(layout, size);
}

function swipeAt(layout: Layout, { width, height }: { width: number; height: number }) {
  test(`a swipe across the held hand picks nothing and a tap picks at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await layout.keep(page);
    await open(page, "cost");
    const hand = await handOf(page);
    const { swipe, tap } = await finger(page);
    /** Where the row of cards starts: beside the panel on a phone held sideways. */
    const rowLeft = (await cardRect(page, hand[0]!)).x;
    const from = centre(await cardRect(page, hand[1]!));
    // Lifted over the panel's answers.
    const decline = centre((await stop(page, "decline"))!);
    await swipe(from, decline, 16);
    await ready(page);
    expect(await picked(page)).toEqual([]);
    expect(await pending(page), "and nothing was answered").toBe("chooseCostCards");
    // The swipe may have scrolled the row: a tap picks a card that now lies wholly in it.
    const lies = await Promise.all(hand.map((id) => cardRect(page, id)));
    const whole = lies.find(({ x, width: wide }) => x >= rowLeft - 1 && x + wide <= width)!;
    await tap({ x: whole.x + 14, y: whole.y + whole.height / 3 });
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    expect(errors).toEqual([]);
  });
}

/** A cost of two: with one picked, neither the button, Enter nor Start sends it, which would drop the Response. */
function shortCost(layout: Layout) {
  test("a cost of two cards is not sent with one, by the button, Enter or Start", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await layout.keep(page);
    await open(page, "cost-two");
    const hand = await handOf(page);
    await press(page, hand[0]!);
    expect(await picked(page)).toEqual([hand[0]]);
    expect(await stop(page, "confirm"), "the button cannot be pressed").toBeNull();
    expect(await hasText(page, "1 more to pick")).toBe(true);
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await picked(page), "Enter sends nothing").toEqual([hand[0]]);
    expect(await pending(page)).toBe("chooseCostCards");
    await padWake(page);
    await padTap(page, PAD.start);
    await ready(page);
    expect(await pending(page), "Start sends nothing").toBe("chooseCostCards");
    expect(await discardOf(page)).not.toContain(hand[0]);
    // Start had nothing to send, so it was the pause menu's: B shuts it.
    await padTap(page, PAD.b);
    await ready(page);
    await press(page, hand[1]!);
    expect(await picked(page)).toEqual([hand[0], hand[1]]);
    expect(await stop(page, "confirm")).not.toBeNull();
    await padTap(page, PAD.start);
    await waitFor(async () => (await pending(page)) !== "chooseCostCards", "Start sends both");
    expect(await discardOf(page)).toEqual(expect.arrayContaining([hand[0], hand[1]]));
    expect(errors).toEqual([]);
  });
}

export function heldPickTests(layout: Layout): void {
  shortCost(layout);
  discardAt(layout, "research", { width: 1440, height: 900 });
  discardAt(layout, "meditate", { width: 1024, height: 768 });
  discardAt(layout, "bunker", { width: 768, height: 1024 });
  peekAt(layout, { width: 768, height: 1024 });
  peekAt(layout, { width: 1024, height: 768 });

  test.describe("a large tablet by touch", () => {
    test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });

    test("looks past the held row with Peek and comes back with its pick", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await open(page, "cost");
      const hand = await handOf(page);
      const tap = async (rect: Rect) => {
        const at = centre(rect);
        await page.touchscreen.tap(at.x, at.y);
        await ready(page);
      };
      const card = await cardRect(page, hand[0]!);
      await tap({ ...card, height: (card.height * 2) / 3 });
      expect(await picked(page)).toEqual([hand[0]]);
      const [peek] = await findVisibleText(page, "Peek");
      expect(peek, "Peek is offered to a touch screen at this width").toBeDefined();
      // A found word's x and y are its middle.
      await tap({ x: peek!.x, y: peek!.y, width: 0, height: 0 });
      await waitFor(async () => (await stop(page, "peek-back")) !== null, "the peek banner");
      await shot(page, layout.name, "peek");
      expect(await pending(page), "peeking answers nothing").toBe("chooseCostCards");
      await tap((await stop(page, "peek-back"))!);
      await waitFor(async () => (await stop(page, "confirm")) !== null, "the question back");
      expect(await picked(page)).toEqual([hand[0]]);
      expect(errors).toEqual([]);
    });
  });

  test("the asking identity is shown large on the side that asks", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await layout.keep(page);
    await open(page, "research");
    const source = centre((await stop(page, "option:held-source"))!);
    await page.mouse.move(source.x, source.y);
    const shownKey = () =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { hoverShown(): string | null } }).__mcBoardDebug.hoverShown(),
      );
    await waitFor(async () => (await shownKey())?.includes("heldSource"), "the identity shown large");
    const slot = (await shownKey())!.replace("card-id:", "");
    const face = await page.evaluate(
      (name) =>
        (
          window as unknown as { __mcBoardDebug: { cardHoverFace(slot: string): unknown } }
        ).__mcBoardDebug.cardHoverFace(name),
      slot,
    );
    // Bruce Banner asks: the card's default side is Hulk.
    expect(face).toEqual({ kind: "alterEgo" });
    await page.waitForTimeout(600);
    await shot(page, layout.name, "research-hover");
    expect(errors).toEqual([]);
  });

  for (const size of [
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    cardsAt(layout, size);
    costAt(layout, size);
  }

  test("the asking card is read, the pick made with the keys, and Escape takes it back", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await layout.keep(page);
    await open(page, "cards");
    const source = centre((await stop(page, "option:held-source"))!);
    await page.mouse.move(source.x, source.y);
    await waitFor(
      () =>
        page.evaluate(() =>
          (window as unknown as { __mcBoardDebug: { hoverShown(): string | null } }).__mcBoardDebug.hoverShown(),
        ),
      "the asking card shown large",
    );
    await page.mouse.move(2, 2);

    const offered = await offeredOf(page);
    // A card that cannot be picked can still be read under the mouse.
    const greyed = (await handOf(page)).find((id) => !offered.includes(id))!;
    const over = await cardRect(page, greyed);
    await page.mouse.move(over.x + over.width / 2, over.y + over.height / 3);
    await waitFor(
      () =>
        page.evaluate(
          (id) =>
            (window as unknown as { __mcBoardDebug: { hoverShown(): string | null } }).__mcBoardDebug.hoverShown() ===
            id,
          greyed,
        ),
      "the greyed card shown large",
    );
    await page.mouse.move(2, 2);
    const focused = () => focusedOf(page);
    // The first press lands on a card to pick, not on the card asking.
    await page.keyboard.press("ArrowRight");
    await settle(page);
    expect(offered.map((id) => `option:${id}`)).toContain(await focused());
    const card = (await focused())!.slice("option:".length);
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await picked(page)).toEqual([card]);
    // The Peek key (R, the default left-handed layout) looks past the held row, and brings the question back with its pick.
    await page.keyboard.press("r");
    await waitFor(async () => (await stop(page, "peek-back")) !== null, "the table looked at");
    await page.keyboard.press("r");
    await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question back");
    await ready(page);
    expect(await picked(page)).toEqual([card]);
    // The first press drops the focus, the next takes the play back, as on the decision's sheet.
    await page.keyboard.press("Escape");
    await ready(page);
    expect(await pending(page)).toBe("chooseCards");
    await page.keyboard.press("Escape");
    await waitFor(async () => (await pending(page)) === null, "the play taken back");
    expect(await handOf(page)).toEqual(expect.arrayContaining(offered));
    expect(errors).toEqual([]);
  });

  test("a log over the whole table shuts on the first Escape, and the question under it is not answered unseen", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 412, height: 924 });
    await layout.keep(page);
    await open(page, "cards");
    const { offered } = await heldUp(page);
    await press(page, offered[0]!);
    await openLog(page, false);
    await page.keyboard.press("Escape");
    await tableLog(page).waitFor({ state: "hidden" });
    await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question back");
    expect(await pending(page)).toBe("chooseCards");
    expect(await picked(page), "with its pick").toEqual([offered[0]]);
    expect(errors).toEqual([]);
  });

  test("a pad picks the cost and sends it", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await layout.keep(page);
    await open(page, "cost");
    const hand = await handOf(page);
    await padWake(page);
    await padTap(page, PAD.right);
    await settle(page);
    const card = (await focusedOf(page))!.slice("option:".length);
    expect(hand, "the ring on a card of the hand").toContain(card);
    await padTap(page, PAD.a);
    await ready(page);
    expect(await picked(page)).toEqual([card]);
    // View is the panel's Peek, there and back.
    await padTap(page, PAD.view);
    await waitFor(async () => (await stop(page, "peek-back")) !== null, "the table looked at");
    await ready(page);
    await padTap(page, PAD.view);
    await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question back");
    await ready(page);
    expect(await picked(page)).toEqual([card]);
    /** Down to the answers, then along them to the one that sends. */
    for (const [button, there] of [
      [PAD.down, (at: string | null) => at === "confirm" || at === "decline"],
      [PAD.left, (at: string | null) => at === "confirm"],
    ] as const)
      for (let i = 0; i < 12 && !there(await focusedOf(page)); i++) {
        await padTap(page, button);
        await settle(page);
      }
    expect(await focusedOf(page), "the commit button with the ring").toBe("confirm");
    await padTap(page, PAD.a);
    await waitFor(async () => (await pending(page)) !== "chooseCostCards", "the cost paid");
    expect(await discardOf(page)).toContain(card);
    expect(errors).toEqual([]);
  });

  test("a question that comes with a card still in the air is asked on the table, not in a popup", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await layout.keep(page);
    await open(page, "meditate-twice");
    const choiceId = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.choiceId ?? null");
    const asked = await choiceId();
    await press(page, (await offeredOf(page))[0]!);
    const running = () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean } } }
          ).__mcBoardDebug.looseMotion().running,
      );
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    await waitFor(async () => ((await choiceId()) !== asked ? true : null), "the second question");
    expect(await running(), "the first card is still in the air").toBe(true);
    await waitFor(async () => ((await running()) ? null : true), "the card at rest");
    await waitFor(() => stop(page, "option:held-source"), "asked on the table");
    await ready(page);
    const next = (await offeredOf(page))[0]!;
    await press(page, next);
    expect(await picked(page)).toEqual([next]);
    expect(errors).toEqual([]);
  });

  test("the card paid with flies from the held hand to the discard pile", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await layout.keep(page);
    await open(page, "cost");
    const card = (await handOf(page))[0]!;
    await press(page, card);
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    const flying = await waitFor(
      () =>
        page.evaluate(() => {
          const hook = window as unknown as {
            __mcBoardDebug: {
              looseMotion(): { running: boolean; plan: { acts: Record<string, unknown>[] } | null };
            };
          };
          const motion = hook.__mcBoardDebug.looseMotion();
          return motion.running ? motion.plan!.acts : null;
        }),
      "the card in the air",
    );
    expect(flying).toContainEqual(expect.objectContaining({ kind: "throw", card, from: "hand", pile: "p1" }));
    expect(errors).toEqual([]);
  });
}
