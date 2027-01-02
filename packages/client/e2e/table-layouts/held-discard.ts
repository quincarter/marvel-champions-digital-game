/**
 * The end-of-turn discard on a table of loose cards: the hand lifts off the table and is held large, cards are picked
 * there, and a panel holds Discard, Keep all and Nevermind. No sheet covers the table. Each layout's own specs call
 * these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  focusRect,
  hasText,
  pressEndTurn,
  settle,
  trackPageErrors,
  waitFor,
} from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { declineMulligans, gameFacts, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { teamUpGone } from "./layout-helpers.js";
import { cardRect, centre, expectOnScreen, finger } from "./shared.js";
import { reach } from "./villain-pick.js";

/** A question answers no press for its first moment (`INLINE_ARM_MS`), and the hand takes its moment to come up. */
const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(600);
};
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const handOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
const discardOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].discard");

/** A button of the decision, by what a press on it does; null while it cannot be pressed. */
const answer = (page: Page, key: "confirm" | "decline") =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;

/** A press on the strip of a card that no neighbor covers. */
const press = async (page: Page, id: string) => {
  const at = await cardRect(page, id);
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 3);
  await ready(page);
};

/** The hero's hand made `count` cards, from or back to the top of their own deck: the fixture deals a fixed hand. */
const resizeHand = (page: Page, count: number) =>
  page.evaluate(async (size) => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { game: { players: { hand: string[]; deck: string[] }[] } } } };
    };
    const player = appSession().store.state.game.players[0]!;
    const all = [...player.hand, ...player.deck];
    Object.assign(player, { hand: all.slice(0, size), deck: all.slice(size) });
  }, count);

async function endTurn(page: Page, query: string, count: number): Promise<void> {
  await openApp(page, query, { landing: "Board" });
  await waitFor(() => focusRect(page, "basic:endTurn"), "the first turn");
  await teamUpGone(page);
  await resizeHand(page, count);
  await settle(page);
  await pressEndTurn(page);
  await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
  await ready(page);
}

const FIXTURE = "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1";
/** The end of a turn with `cards` in hand, where the hand is held large for the discard. */
export const endTurnOverHandSize = (page: Page, cards: number) => endTurn(page, FIXTURE, cards);
/** Tony Stark's, the fixture's hero. */
const HAND_SIZE = 6;

/** The size's own hand: shown whole and picked from, with some owed where it is over the hand size. */
function pickedAt(
  keepLayout: (page: Page) => Promise<unknown>,
  { width, height, cards }: { width: number; height: number; cards: number },
): void {
  test(`the discard is picked from the hand held large at ${width}x${height}, ${cards} in hand`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width, height });
    await keepLayout(page);
    await endTurn(page, FIXTURE, cards);

    const hand = await handOf(page);
    expect(hand).toHaveLength(cards);
    // Over the hand size some must go, and "Keep all" is not offered.
    const required = Math.max(0, cards - HAND_SIZE);
    const first = await cardRect(page, hand[0]!);
    expectOnScreen(page, first, "the first card");
    expect(first.width, "large enough to read").toBeGreaterThanOrEqual(64);
    const lies = await Promise.all(hand.map((id) => cardRect(page, id)));
    expect(new Set(lies.map(({ y }) => Math.round(y))).size, "one row").toBe(1);
    // Every engaged minion, its health at the foot of its card, stays in sight over the hand and the panel.
    const minions = await gameFacts<string[]>(
      page,
      "(s) => s.game.players[0].playArea.filter((id) => s.game.cardPool[s.game.instances[id].cardId].type === 'minion')",
    );
    expect(minions).toHaveLength(4);
    const nevermind = (await focusRect(page, "handBack"))!;
    for (const id of minions) {
      const minion = await cardRect(page, id);
      for (const over of [...lies, nevermind]) expect(overlaps(over, minion), "a minion covered").toBe(false);
    }
    expect(await answer(page, "confirm"), "Discard waits for a pick").toBeNull();
    expect((await answer(page, "decline")) !== null, "Keep all").toBe(required === 0);
    if (required > 0) expect(await hasText(page, `${required} more to pick`), "how many are owed").toBe(true);

    // Picked and taken back: nothing has gone, and Discard waits again.
    await press(page, hand[0]!);
    expect((await answer(page, "decline")) !== null, "Keep all stays beside it").toBe(required === 0);
    if (required > 1) {
      expect(await hasText(page, `${required - 1} more to pick`), "one fewer").toBe(true);
      expect(await answer(page, "confirm"), "Discard waits for the rest").toBeNull();
    }
    await press(page, hand[0]!);
    expect(await answer(page, "confirm")).toBeNull();
    for (const id of hand.slice(0, Math.max(1, required))) await press(page, id);
    expect(await handOf(page), "nothing goes before Discard").toEqual(hand);
    const discard = centre((await answer(page, "confirm"))!);
    await page.mouse.click(discard.x, discard.y);
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "the discard answered");
    expect(await discardOf(page)).toContain(hand[0]);
    expect(errors).toEqual([]);
  });
}

/**
 * The last card of the hand is asked about by its name, with one press for each answer and nothing to pick first
 * (#1827). Classic asks it on its decision sheet, the other tables with the card held large.
 */
export function lastCardTests(
  keepLayout: (page: Page) => Promise<unknown>,
  sizes: readonly { readonly width: number; readonly height: number }[],
): void {
  const open = async (page: Page, size: { width: number; height: number }) => {
    await page.setViewportSize(size);
    await keepLayout(page);
    await endTurn(page, FIXTURE, 1);
    const [card] = await handOf(page);
    const name = await gameFacts<string>(
      page,
      "(s) => s.game.cardPool[s.game.instances[s.game.players[0].hand[0]].cardId].name",
    );
    expect(await hasText(page, `Discard ${name}?`), "asked by the card's name").toBe(true);
    expect(await hasText(page, "select any number"), "nothing to count").toBe(false);
    expect(await hasText(page, "Keep all"), "one card is not all").toBe(false);
    return card!;
  };
  const answered = (page: Page) =>
    waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "the question answered");

  for (const size of sizes) {
    const at = `${size.width}x${size.height}`;
    test(`one press discards the last card at ${at}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      const card = await open(page, size);
      const discard = (await answer(page, "confirm"))!;
      expectOnScreen(page, discard, "Discard");
      await page.mouse.click(centre(discard).x, centre(discard).y);
      await answered(page);
      expect(await discardOf(page)).toEqual([card]);
      expect(errors).toEqual([]);
    });

    test(`one press keeps the last card at ${at}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      const card = await open(page, size);
      const keep = (await answer(page, "decline"))!;
      expectOnScreen(page, keep, "Keep");
      await page.mouse.click(centre(keep).x, centre(keep).y);
      await answered(page);
      expect(await discardOf(page)).toEqual([]);
      expect(await handOf(page)).toContain(card);
      expect(errors).toEqual([]);
    });
  }

  test("a stray Enter does not throw the last card away, and Enter on Discard does", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    const card = await open(page, sizes[0]!);
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await pending(page), "still asked").toBe("discardDownToHandSize");
    expect(await handOf(page)).toEqual([card]);
    const focused = () =>
      page.evaluate(() =>
        (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
      );
    for (let i = 0; i < 6 && (await focused()) !== "confirm"; i++) {
      await page.keyboard.press("Tab");
      await settle(page);
    }
    expect(await focused(), "Discard with the ring, and no card picked").toBe("confirm");
    await page.keyboard.press("Enter");
    await answered(page);
    expect(await discardOf(page)).toEqual([card]);
    expect(errors).toEqual([]);
  });
}

/**
 * A card effect that may discard one card (#1827) is not answered by a stray key, in one's own turn or in the docked
 * villain phase: the end-of-turn discard never started with a pick, an effect's lone card would.
 */
export function effectDiscardTests(keepLayout: (page: Page) => Promise<unknown>): void {
  const strayKeys = async (page: Page, card: string) => {
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await pending(page), "Enter with nothing focused sends nothing").toBe("chooseCards");
    await padWake(page);
    await padTap(page, PAD.start);
    await ready(page);
    expect(await pending(page), "nor does Start").toBe("chooseCards");
    expect(await handOf(page)).toContain(card);
    // Start had nothing to send, so it was the pause menu's: B shuts it.
    await padTap(page, PAD.b);
    await ready(page);
  };
  const cardAsked = (page: Page) => gameFacts<string>(page, "(s) => s.game.pendingChoice.options[0].ref.instanceId");
  const discards = async (page: Page, card: string) => {
    const discard = (await answer(page, "confirm"))!;
    await page.mouse.click(centre(discard).x, centre(discard).y);
    await waitFor(async () => (await pending(page)) !== "chooseCards", "one press answers");
    // Read off the hand: with the deck empty, the discard pile is shuffled straight back into it.
    expect(await handOf(page)).not.toContain(card);
  };

  test("an effect's one card to discard waits for its answer", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=lone-discard&pick=scout", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "chooseCards", "the question", 60_000);
    await ready(page);
    expect(await hasText(page, "iscard Bamf!?"), "asked by the card's name").toBe(true);
    const card = await cardAsked(page);
    await strayKeys(page, card);
    await discards(page, card);
    expect(errors).toEqual([]);
  });

  test.describe("in the docked villain phase", () => {
    test.use({ hasTouch: true });

    test("an effect's one card to discard waits for its answer", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await installPad(page);
      await keepLayout(page);
      await reach(page, "lone-discard&pick=villain");
      await ready(page);
      const card = await cardAsked(page);
      await strayKeys(page, card);
      await discards(page, card);
      expect(errors).toEqual([]);
    });
  });
}

export function heldDiscardPhoneTests(keepLayout: (page: Page) => Promise<unknown>): void {
  for (const size of [
    { width: 375, height: 667, cards: 8 },
    { width: 412, height: 924, cards: 6 },
    { width: 667, height: 375, cards: 8 },
    { width: 860, height: 360, cards: 6 },
  ])
    pickedAt(keepLayout, size);
  lastCardTests(keepLayout, [{ width: 375, height: 667 }]);

  for (const { width, height } of [
    { width: 375, height: 667 },
    { width: 667, height: 375 },
  ])
    test(`a swipe along a crowded hand scrolls it and picks nothing at ${width}x${height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height });
      await keepLayout(page);
      await endTurn(page, FIXTURE, 12);
      const hand = await handOf(page);
      const before = await cardRect(page, hand[1]!);
      const { swipe, tap } = await finger(page);
      const from = centre(before);
      // Lifted over another card of the row.
      await swipe(from, { x: from.x - 90, y: from.y }, 16);
      await ready(page);
      expect((await cardRect(page, hand[1]!)).x, "the row moved").toBeLessThan(before.x - 40);
      const picked = () =>
        page.evaluate(() =>
          (window as unknown as { __mcChoiceDebug: { selected(): string[] } }).__mcChoiceDebug.selected(),
        );
      expect(await picked(), "and nothing was picked").toEqual([]);
      expect(await pending(page)).toBe("discardDownToHandSize");
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/swiped-${width}.png` });

      // A tap on a card where it now lies does pick it.
      const shown: string[] = [];
      for (const id of hand) {
        const at = await cardRect(page, id);
        if (at.x >= before.x - 20 && at.x + at.width <= width) shown.push(id);
      }
      await tap(centre(await cardRect(page, shown[0]!)));
      await waitFor(async () => (await picked()).length === 1, "the card picked");
      expect(errors).toEqual([]);
    });
}

export function heldDiscardTests(keepLayout: (page: Page) => Promise<unknown>): void {
  for (const size of [
    { width: 768, height: 1024, cards: 9 },
    { width: 1024, height: 768, cards: 5 },
    { width: 1440, height: 900, cards: 8 },
    { width: 2560, height: 957, cards: 2 },
  ])
    pickedAt(keepLayout, size);
  lastCardTests(keepLayout, [{ width: 2560, height: 957 }]);
  effectDiscardTests(keepLayout);

  test("the hand is picked from with the keys alone, and each card can be read", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await endTurn(page, FIXTURE, 6);
    const hand = await handOf(page);
    const focused = () =>
      page.evaluate(() =>
        (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
      );
    const walk = async (key: string, to: (at: string | null) => boolean, what: string) => {
      for (let i = 0; i < 12 && !to(await focused()); i++) {
        await page.keyboard.press(key);
        await settle(page);
      }
      expect(to(await focused()), what).toBe(true);
    };
    await page.mouse.move(...(Object.values(centre(await cardRect(page, hand[2]!))) as [number, number]));
    await waitFor(
      () =>
        page.evaluate(
          (id) =>
            (window as unknown as { __mcBoardDebug: { hoverShown(): string | null } }).__mcBoardDebug.hoverShown() ===
            id,
          hand[2],
        ),
      "the card read large under the mouse",
    );
    await page.mouse.move(2, 2);
    await settle(page);

    await walk("ArrowRight", (at) => at?.startsWith("option:") === true, "a card with the ring");
    await page.keyboard.press("e");
    await waitFor(async () => (await activeScenes(page)).includes("InspectOverlay"), "the card opened to read");
    await page.keyboard.press("Escape");
    await waitFor(async () => !(await activeScenes(page)).includes("InspectOverlay"), "and closed");
    expect(await pending(page), "still asked").toBe("discardDownToHandSize");
    await ready(page);
    await page.keyboard.press("Enter");
    await settle(page);
    expect(await answer(page, "confirm"), "picked").not.toBeNull();
    await walk("ArrowDown", (at) => at === "confirm" || at === "decline", "the answers with the ring");
    await walk("ArrowLeft", (at) => at === "confirm", "Discard with the ring");
    await page.keyboard.press("Enter");
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "the discard answered");
    expect(await discardOf(page)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("a pad picks a card, goes back with B, and keeps the hand", async ({ page }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
    await declineMulligans(page);
    await settle(page);
    const hand = await handOf(page);
    await padWake(page);
    const asked = async () => {
      await pressEndTurn(page);
      await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
      await ready(page);
    };
    await asked();
    await padTap(page, PAD.right);
    await padTap(page, PAD.a);
    await settle(page);
    expect(await answer(page, "confirm"), "a card picked").not.toBeNull();
    // B lets go of the card with the ring first, then goes back.
    await padTap(page, PAD.b);
    await settle(page);
    expect(await pending(page)).toBe("discardDownToHandSize");
    await padTap(page, PAD.b);
    await waitFor(async () => (await pending(page)) === null, "back on the turn");
    await settle(page);
    expect(await handOf(page)).toEqual(hand);

    await asked();
    await padTap(page, PAD.x);
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "kept");
    expect(await discardOf(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("each hero of a team is asked from their own hand", async ({ page }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await startGame(page, {
      scenarioId: "rhino",
      decks: ["core-spider-man-justice", "core-iron-man-aggression"],
      seed: 3,
    });
    await declineMulligans(page);
    await settle(page);
    const decider = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.playerId ?? null");
    const handOfDecider = () =>
      gameFacts<string[]>(
        page,
        "(s) => s.game.players.find((seat) => seat.playerId === s.game.pendingChoice.playerId).hand",
      );
    await clickFocus(page, "basic:endTurn");
    await waitFor(
      async () =>
        (await gameFacts<number>(page, "(s) => s.game.step.activePlayerId === s.game.players[1].playerId ? 1 : 0")) ===
        1,
      "the second hero's turn",
    );
    await settle(page);
    await pressEndTurn(page);
    const asked: string[] = [];
    for (const seat of ["the first", "the second"]) {
      await waitFor(
        async () => (await pending(page)) === "discardDownToHandSize" && !asked.includes((await decider())!),
        `${seat} hero's discard`,
      );
      await ready(page);
      asked.push((await decider())!);
      const hand = await handOfDecider();
      const lies = await Promise.all(hand.map((id) => cardRect(page, id)));
      expect(
        lies.every(({ width }) => width >= 72),
        `${seat} hero's hand held large`,
      ).toBe(true);
      await press(page, hand[0]!);
      const discard = centre((await answer(page, "confirm"))!);
      await page.mouse.click(discard.x, discard.y);
    }
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "both answered");
    expect(new Set(asked).size).toBe(2);
    expect(errors).toEqual([]);
  });

  test("Keep all goes on with the whole hand, and Nevermind goes back to the turn", async ({ page }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
    await declineMulligans(page);
    await settle(page);
    const hand = await handOf(page);
    const version = await gameFacts<number>(page, "(s) => s.version");

    await pressEndTurn(page);
    await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
    await ready(page);
    await clickFocus(page, "handBack");
    await waitFor(async () => (await pending(page)) === null, "back on the turn");
    await settle(page);
    expect(await handOf(page)).toEqual(hand);
    expect(await gameFacts<number>(page, "(s) => s.version")).toBe(version);

    // The keys: G is Keep all, as it is Decline on the sheet.
    await pressEndTurn(page);
    await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard again");
    await ready(page);
    expect(await activeScenes(page)).toContain("ChoiceOverlay");
    await page.keyboard.press("g");
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "kept");
    expect(await discardOf(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
