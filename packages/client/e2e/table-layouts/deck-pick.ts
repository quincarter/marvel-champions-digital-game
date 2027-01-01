/**
 * A question about cards found in a deck on a table of loose cards (#1829): the cards lie large over the table, off
 * their pile, and the villain and the main scheme stay in view. Each layout's own specs call these with its way of
 * opening the app. The games are `store/dev-deck-pick-game.ts`.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  clickText,
  handInstanceFor,
  hasText,
  isSceneUp,
  rectsOverlap,
  settle,
  trackPageErrors,
  waitFor,
} from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import {
  discardOf,
  focusedOf,
  handOf,
  offeredOf,
  pending,
  picked,
  press,
  ready,
  shot,
  stop,
  type Layout,
} from "./held-pick.js";
import { playFromHand } from "../x-men-helpers.js";
import { pickDensity } from "./table-density.js";
import { openLog, tableLog } from "./table-log.js";
import { drawnThreat } from "./villain-helpers.js";
import { cardRect, cast, centre, expectOnScreen, finger } from "./shared.js";

type Size = { readonly width: number; readonly height: number };
type Pick = "few" | "covered" | "covered-many" | "many" | "look" | "discard" | "order";

/** The games of `store/dev-flyout-game.ts`. */
type Flyout = "patrol" | "target" | "target-many" | "target-discard" | "apartment";

const deckOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].deck");

async function open(
  page: Page,
  layout: Layout,
  pick: Pick | Flyout,
  size?: Size,
  fixture: "deck-pick" | "flyout" = "deck-pick",
): Promise<void> {
  if (size) await page.setViewportSize(size);
  await layout.keep(page);
  await openApp(page, `screen=board&unlock=all&fixture=${fixture}&pick=${pick}`, { landing: "Board" });
  await waitFor(async () => (await pending(page)) !== null, "the question", 60_000);
  await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question on the table", 30_000);
  await ready(page);
  // Shuri beside T'Challa plays the Team-Up splash, which takes a press for itself.
  await waitFor(async () => !(await isSceneUp(page, "TeamUpSplashOverlay")), "the splash over", 20_000);
}

const confirm = async (page: Page) => {
  const at = centre((await stop(page, "confirm"))!);
  await page.mouse.click(at.x, at.y);
};

/** Every pick among cards in play has one more card, that no table draws: the draw itself turns it down. */
const noRoomInPlay = (page: Page) =>
  page.addInitScript(() => {
    interface Ask {
      readonly hand?: unknown;
      readonly cards: readonly string[];
      readonly panel: { readonly options: readonly { readonly instanceId: string }[] } | null;
    }
    interface Board {
      askOnTable(key: string, ask: Ask | null): boolean;
    }
    const wait = setInterval(() => {
      const { __mcGame } = window as unknown as { __mcGame?: { scene: { getScene(key: string): Board | null } } };
      const board = __mcGame?.scene.getScene("Board");
      if (!board?.askOnTable) return;
      clearInterval(wait);
      const asks = board.askOnTable.bind(board);
      const nowhere = "nowhere";
      board.askOnTable = (key, ask) => {
        if (!ask?.panel || ask.hand) return asks(key, ask);
        const options = [...ask.panel.options, { ...ask.panel.options[0]!, instanceId: nowhere }];
        return asks(key, { ...ask, cards: [...ask.cards, nowhere], panel: { ...ask.panel, options } });
      };
    }, 5);
  });

/** Cards come out of the encounter deck, a search may take nothing, and enemies with no place to be lit come out too. */
function flyoutsAt(layout: Layout, size: Size) {
  const at = `${size.width}x${size.height}`;
  test(`a minion searched for in the encounter deck is picked on the table at ${at}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "patrol", size, "flyout");
    const reveal = centre((await stop(page, "reveal"))!);
    await page.mouse.click(reveal.x, reveal.y);
    const [first] = await offeredOf(page);
    await waitFor(async () => (await stop(page, `option:${first}`)) !== null, "the minions turned over");
    await ready(page);
    await press(page, first!);
    expect(await picked(page)).toEqual([first]);
    await shot(page, layout.name, "flyout-patrol");
    await confirm(page);
    await waitFor(
      () => gameFacts<boolean>(page, `(s) => s.game.players.some((player) => player.playArea.includes("${first}"))`),
      "the minion in play",
    );
    expect(errors).toEqual([]);
  });

  test(`a search that may take nothing is passed on the table at ${at}`, async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "apartment", size, "flyout");
    const hand = await handOf(page);
    for (const id of await offeredOf(page)) expectOnScreen(page, await cardRect(page, id), "a found card");
    await shot(page, layout.name, "flyout-search");
    const decline = centre((await stop(page, "decline"))!);
    await page.mouse.click(decline.x, decline.y);
    await waitFor(async () => (await pending(page)) === null, "the search over");
    expect(await handOf(page)).toEqual(hand);
  });

  test(`enemies the table cannot light up come out over it to be picked at ${at}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await noRoomInPlay(page);
    await open(page, layout, "target", size, "flyout");
    const offered = await offeredOf(page);
    const lies = await Promise.all(offered.map((id) => cardRect(page, id)));
    expect(new Set(lies.map(({ y }) => Math.round(y))).size, "one row").toBe(1);
    expect(await hasText(page, "Engaged with She-Hulk"), "whose enemy it is").toBe(true);
    await press(page, offered[1]!);
    expect(await picked(page)).toEqual([offered[1]]);
    await shot(page, layout.name, "flyout-target");
    await confirm(page);
    await waitFor(
      () => gameFacts<boolean>(page, `(s) => (s.game.instances["${offered[1]}"]?.damage ?? 9) > 0`),
      "the damage dealt",
    );
    expect(errors).toEqual([]);
  });
}

/** Eight enemies, seven of them another player's: each is lit where it lies and answers by itself. */
function crowdAt(layout: Layout, size: Size) {
  test(`a crowd of enemies is lit where it lies at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "target-many", size, "flyout");
    const offered = await offeredOf(page);
    expect(offered.length).toBe(9);
    for (const id of offered) expectOnScreen(page, await cardRect(page, id), "an enemy");
    expect(await stop(page, "confirm"), "no cards out to confirm").toBeNull();
    const last = offered.at(-1)!;
    await press(page, last);
    await waitFor(
      () => gameFacts<boolean>(page, `(s) => (s.game.instances["${last}"]?.damage ?? 9) > 0`),
      "the damage dealt by the press alone",
    );
    expect(errors).toEqual([]);
  });
}

/** With motion on, a searched deck is seen shuffled when the search is over, and not before. */
function shuffledAt(layout: Layout, size: Size) {
  test.describe("with motion on", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`a searched deck is shuffled on the table at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await open(page, layout, "apartment", size, "flyout");
      const shuffles = () => page.evaluate(() => (window as never as Hook).__mcBoardDebug.shuffles());
      const [first] = await offeredOf(page);
      await press(page, first!);
      expect(await shuffles()).toBe(0);
      const lay = await cardRect(page, first!);
      await page.evaluate((id) => {
        const at = window as never as Hook & { tookOff?: number | undefined };
        const look = (): void => {
          at.tookOff ??= at.__mcBoardDebug.flights().find(([card]) => card === id)?.[1].x;
          if (at.tookOff === undefined) requestAnimationFrame(look);
        };
        look();
      }, first!);
      await confirm(page);
      await waitFor(async () => ((await shuffles()) === 1 ? true : null), "the deck seen shuffled");
      expect(await handOf(page)).toContain(first);
      const tookOff = await page.evaluate(() => (window as never as { tookOff?: number }).tookOff);
      expect(Math.abs(tookOff! - lay.x), "to the hand from where it lay, not out of the deck again").toBeLessThan(60);
      expect(errors).toEqual([]);
    });
  });
}

/** Heimdall: one of three is discarded, and the same answer asks the order of the two left, which stay where they lie. */
function followedAt(layout: Layout, size: Size) {
  test.describe("with motion on", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`a second question follows on the table at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await open(page, layout, "discard", size);
      const [first, ...left] = await offeredOf(page);
      await press(page, first!);
      await confirm(page);
      await waitFor(async () => (await offeredOf(page)).length === left.length || null, "the second question");
      await ready(page);
      for (const id of left) await press(page, id);
      expect(await picked(page), "picked on the cards that lie there").toEqual(left);
      await confirm(page);
      await waitFor(async () => (await pending(page)) === null, "the order given");
      expect(errors).toEqual([]);
    });
  });
}

/** The hand is asked while the damage that came with the question is still on its way: it waits, and opens no popup. */
function askedInMotionAt(layout: Layout, size: Size) {
  test.describe("with motion on", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`a question asked while cards move waits for the table at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await open(page, layout, "target-discard", size, "flyout");
      const [villain] = await offeredOf(page);
      type Watched = { moved?: boolean; __mcBoardDebug: { looseMotion(): { running: boolean } } };
      await page.evaluate(() => {
        const at = window as never as Watched;
        const look = (): void => {
          at.moved ||= at.__mcBoardDebug.looseMotion().running;
          if (!at.moved) requestAnimationFrame(look);
        };
        look();
      });
      await press(page, villain!);
      const hand = await handOf(page);
      await waitFor(async () => hand.includes((await offeredOf(page))[0]!) || null, "the hand asked");
      // The box of the table's own question; the popup has none.
      await waitFor(() => stop(page, "option:held-source"), "asked on the table", 20_000);
      expect(await page.evaluate(() => (window as never as Watched).moved), "the damage was seen to move").toBe(true);
      await ready(page);
      await press(page, hand[0]!);
      expect(await picked(page)).toEqual([hand[0]]);
      await confirm(page);
      await waitFor(async () => !(await handOf(page)).includes(hand[0]!) || null, "the discard");
      expect(errors).toEqual([]);
    });
  });
}

/** A cost that picks cards in play has a title with no card's name, so the peek banner puts it there. */
function peekedCostAt(layout: Layout, size: Size) {
  test(`the banner past a cost paid with cards in play names its card at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await noRoomInPlay(page);
    await layout.keep(page);
    await openApp(page, "screen=board&unlock=all&fixture=repurpose", { landing: "Board" });
    const card = await waitFor(() => handInstanceFor(page, "31016"), "Repurpose in the hand", 60_000);
    await settle(page);
    await playFromHand(page, false, card, () => isSceneUp(page, "ChoiceOverlay"));
    await waitFor(() => stop(page, "option:held-source"), "the cost asked over the table", 20_000);
    await ready(page);
    await clickText(page, "Peek", { until: async () => (await stop(page, "peek-back")) !== null });
    expect(await hasText(page, "Repurpose: choose a card to discard"), "what the banner says").toBe(true);
    expect(errors).toEqual([]);
  });
}

/** The window changes size with the cards out over the table: they are laid out again, and still wait for the button. */
function resizedFrom(layout: Layout, size: Size, to: Size) {
  test(`enemies out over the table stay there from ${size.width}x${size.height} to ${to.width}x${to.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await noRoomInPlay(page);
    await open(page, layout, "target", size, "flyout");
    const asked = await pending(page);
    await page.setViewportSize(to);
    await settle(page);
    await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question again", 20_000);
    await ready(page);
    const [first] = await offeredOf(page);
    expectOnScreen(page, await cardRect(page, first!), "a card");
    await press(page, first!);
    expect(await picked(page)).toEqual([first]);
    expect(await pending(page), "the press only picks").toEqual(asked);
    expect(await stop(page, "confirm")).not.toBeNull();
  });
}

/** One of three: it goes to hand, the others to the discard pile. */
function fewAt(layout: Layout, size: Size) {
  test(`cards found in a deck are picked on the table at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "few", size);
    const offered = await offeredOf(page);
    const hand = await handOf(page);
    const lies = await Promise.all(offered.map((id) => cardRect(page, id)));
    for (const rect of lies) expectOnScreen(page, rect, "a found card");
    expect(lies[0]!.width, "large enough to read").toBeGreaterThanOrEqual(64);
    expect(await drawnThreat(page), "the main scheme's threat is drawn").toBe(0);
    const scheme = await cardRect(page, (await cast(page)).scheme);
    const box = (await stop(page, "option:held-source"))!;
    for (const rect of [...lies, box]) expect(rectsOverlap(rect, scheme), "nothing lies over it").toBe(false);
    expect(await stop(page, "confirm"), "the button waits for a pick").toBeNull();
    await press(page, offered[1]!);
    expect(await picked(page)).toEqual([offered[1]]);
    await shot(page, layout.name, "deck-few");
    expect(await deckOf(page), "nothing moves before the button").toEqual(expect.arrayContaining(offered));
    await confirm(page);
    await waitFor(async () => (await pending(page)) === null, "the pick answered");
    expect(await handOf(page)).toEqual([...hand, offered[1]]);
    expect(await discardOf(page)).toEqual(expect.arrayContaining([offered[0], offered[2]]));
    await settle(page);
    expect(await page.evaluate(() => (window as never as Hook).__mcBoardDebug.millStrips()), "no strip of them").toBe(
      0,
    );
    expect(errors).toEqual([]);
  });
}

interface Hook {
  readonly __mcBoardDebug: {
    millStrips(): number;
    shuffles(): number;
    flights(): readonly (readonly [string, Rect])[];
    hoverShown(): string | null;
  };
}

/** Cards only looked at are read by a press, and Done puts them back. */
function lookAt(layout: Layout, size: Size) {
  test(`cards looked at are read and put back with Done at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "look", size);
    const [first] = await offeredOf(page);
    await press(page, first!);
    await waitFor(() => isSceneUp(page, "InspectOverlay"), "the card read large");
    expect(await pending(page), "reading answers nothing").toBe("lookAt");
    await page.keyboard.press("Escape");
    await waitFor(async () => !(await isSceneUp(page, "InspectOverlay")), "the card put down");
    await ready(page);
    expect(await hasText(page, "Done")).toBe(true);
    await clickText(page, "Peek", { until: async () => (await stop(page, "peek-back")) !== null });
    expect(await hasText(page, "Falcon: look at the top 3 cards"), "the banner keeps the question").toBe(true);
    expect(await hasText(page, "Falcon: falcon"), "the asking card is named once").toBe(false);
    const back = centre((await stop(page, "peek-back"))!);
    await page.mouse.click(back.x, back.y);
    await waitFor(async () => (await stop(page, "confirm")) !== null, "the cards back");
    await ready(page);
    await confirm(page);
    await waitFor(async () => (await pending(page)) !== "lookAt", "the look over");
    expect(errors).toEqual([]);
  });
}

/** With two seats at the screen nothing says what the cards are until the player who may look turns them over. */
function coveredAt(layout: Layout, size: Size) {
  test(`cards for one player's eyes lie facedown until turned over at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "covered", size);
    const offered = await offeredOf(page);
    for (const id of offered) expect(await stop(page, `option:${id}`), "no stop on a facedown card").toBeNull();
    expect(await stop(page, "confirm")).toBeNull();
    await shot(page, layout.name, "deck-covered");
    const button = (await stop(page, "reveal"))!;
    const over = centre(button);
    // On the last card: beside the yellow box, or over a phone's panel.
    const onCard = size.width < 500 ? { x: over.x, y: button.y - 200 } : { x: button.x - 80, y: button.y - 150 };
    await page.mouse.move(onCard.x, onCard.y);
    await page.waitForTimeout(700);
    const shown = await page.evaluate(() => (window as never as Hook).__mcBoardDebug.hoverShown());
    expect(offered, "a facedown card is not shown large").not.toContain(shown);
    await page.mouse.click(over.x, over.y);
    await waitFor(async () => (await stop(page, `option:${offered[0]}`)) !== null, "the cards turned over");
    expect(await picked(page), "turning them over picks nothing").toEqual([]);
    await ready(page);
    const lies = await Promise.all(offered.map((id) => cardRect(page, id)));
    const under = lies.some(
      ({ x, y, width, height }) => onCard.x > x && onCard.x < x + width && onCard.y > y && onCard.y < y + height,
    );
    expect(under, "the mouse had rested on a card").toBe(true);
    await press(page, offered[0]!);
    expect(await picked(page)).toEqual([offered[0]]);
    expect(errors).toEqual([]);
  });
}

/** Peek puts the cards back on their pile and brings them out again, with the pick kept. */
function peekAt(layout: Layout, size: Size) {
  test(`the table is peeked at past the found cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "few", size);
    const offered = await offeredOf(page);
    await press(page, offered[0]!);
    await clickText(page, "Peek", { until: async () => (await stop(page, "peek-back")) !== null });
    await ready(page);
    expect(await pending(page), "peeking answers nothing").toBe("chooseCards");
    const back = centre((await stop(page, "peek-back"))!);
    await page.mouse.click(back.x, back.y);
    await waitFor(async () => (await stop(page, "confirm")) !== null, "the question back with its pick");
    expect(await picked(page)).toEqual([offered[0]]);
    expect(errors).toEqual([]);
  });
}

export function deckPickTests(layout: Layout): void {
  fewAt(layout, { width: 1440, height: 900 });
  fewAt(layout, { width: 1024, height: 768 });
  fewAt(layout, { width: 768, height: 1024 });
  fewAt(layout, { width: 2560, height: 1080 });
  flyoutsAt(layout, { width: 1440, height: 900 });
  flyoutsAt(layout, { width: 1024, height: 768 });
  resizedFrom(layout, { width: 1440, height: 900 }, { width: 1180, height: 820 });
  crowdAt(layout, { width: 1440, height: 900 });
  crowdAt(layout, { width: 1024, height: 768 });
  shuffledAt(layout, { width: 1440, height: 900 });
  followedAt(layout, { width: 1440, height: 900 });
  askedInMotionAt(layout, { width: 1440, height: 900 });
  peekedCostAt(layout, { width: 1440, height: 900 });
  lookAt(layout, { width: 1440, height: 900 });
  coveredAt(layout, { width: 1440, height: 900 });
  peekAt(layout, { width: 1024, height: 768 });

  test("facedown cards are turned over, and one far along the row picked, with a controller", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await open(page, layout, "covered-many");
    await padWake(page);
    await ready(page);
    for (let i = 0; i < 4 && (await focusedOf(page)) !== "reveal"; i++) await padTap(page, PAD.right);
    expect(await focusedOf(page)).toBe("reveal");
    await padTap(page, PAD.a);
    const offered = await offeredOf(page);
    await waitFor(async () => (await stop(page, `option:${offered[0]}`)) !== null, "the cards turned over");
    await ready(page);
    const last = offered.at(-1)!;
    for (let i = 0; i < 24 && (await focusedOf(page)) !== `option:${last}`; i++) await padTap(page, PAD.right);
    expect(await focusedOf(page), "the ring walks to the last card").toBe(`option:${last}`);
    await settle(page);
    expectOnScreen(page, await cardRect(page, last), "the row scrolled to it");
    await padTap(page, PAD.a);
    await ready(page);
    expect(await picked(page)).toEqual([last]);
    const asked = await pending(page);
    // Start sends the answer, as it does every decision's.
    await padTap(page, PAD.start);
    await waitFor(async () => (await pending(page)) !== asked, "the pick answered");
    expect(errors).toEqual([]);
  });

  test("facedown cards are turned over, and one picked, with the keys", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "covered");
    const offered = await offeredOf(page);
    await page.keyboard.press("ArrowRight");
    await settle(page);
    expect(await focusedOf(page)).toBe("reveal");
    await page.keyboard.press("Enter");
    await waitFor(async () => (await stop(page, `option:${offered[0]}`)) !== null, "the cards turned over");
    await ready(page);
    for (let i = 0; i < 6 && !(await focusedOf(page))?.startsWith("option:i"); i++) {
      await page.keyboard.press("ArrowRight");
      await settle(page);
    }
    const card = (await focusedOf(page))!.slice("option:".length);
    expect(offered).toContain(card);
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await picked(page)).toEqual([card]);
    expect(errors).toEqual([]);
  });

  test("cards looked at are put back with the keys", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "look");
    for (let i = 0; i < 6 && (await focusedOf(page)) !== "confirm"; i++) {
      await page.keyboard.press("ArrowRight");
      await settle(page);
    }
    expect(await focusedOf(page)).toBe("confirm");
    await page.keyboard.press("Enter");
    await waitFor(async () => (await pending(page)) !== "lookAt", "the look over");
    expect(errors).toEqual([]);
  });

  test("a tablet's docked log leaves the yellow box whole, its button pressed", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "few", { width: 1024, height: 768 });
    // Back to the turn, the log opened there, and the same ability used again beside it.
    const store = (run: string) =>
      page.evaluate(async (body) => {
        const { appSession } = await import("/src/session.ts" as string);
        await new Function("store", `return (${body})(store)`)(appSession().store);
      }, run);
    await store("(store) => store.rewindTo(store.state.version - 1)");
    await waitFor(async () => (await pending(page)) === null, "the turn");
    await ready(page);
    await openLog(page, false);
    await store(`(store) => {
      const identity = store.state.game.players[0].identity.instanceId;
      const legal = store.state.legal.actions.legal;
      return store.dispatch(
        legal.find(({ action }) => action.kind === "useAbility" && action.instanceId === identity).example,
      );
    }`);
    await waitFor(async () => (await stop(page, "option:held-source")) !== null, "the question beside the log", 30_000);
    await tableLog(page).waitFor({ state: "visible" });
    const [first] = await offeredOf(page);
    await ready(page);
    await press(page, first!);
    expectOnScreen(page, (await stop(page, "confirm"))!, "the button");
    await shot(page, layout.name, "deck-log");
    await confirm(page);
    await waitFor(async () => (await pending(page)) === null, "the pick answered");
  });

  for (const [width, height, density] of [
    [768, 1024, "desktop"],
    [1024, 768, "desktop"],
    [1280, 560, "desktop"],
    [1440, 900, "desktop"],
    [1440, 900, "tablet"],
    [3440, 1440, "desktop"],
  ] as const)
    test(`a long row of found cards lies over the hand, asked at the right, at ${width}x${height} (${density})`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      await open(page, layout, "many", { width, height });
      await pickDensity(page, density);
      await ready(page);
      const first = await cardRect(page, (await offeredOf(page))[0]!);
      const inHand = await cardRect(page, (await handOf(page))[0]!);
      expectOnScreen(page, first, "the first card");
      expect(first.width, "large enough to read").toBeGreaterThanOrEqual(84);
      expect(first.y + first.height, "clear of the hand, which keeps its place").toBeLessThanOrEqual(inHand.y + 1);
      await press(page, (await offeredOf(page))[0]!);
      const button = centre((await stop(page, "confirm"))!);
      expect(button.x, "the box asks at the right, not in the middle").toBeGreaterThan(width * 0.53);
    });

  test("cards put back in order wear their place, and go back in it", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "order");
    const [one, two] = await offeredOf(page);
    await press(page, two!);
    expect(await stop(page, "confirm"), "the button waits for the whole order").toBeNull();
    await press(page, one!);
    expect(await picked(page)).toEqual([two, one]);
    await shot(page, layout.name, "deck-order");
    await confirm(page);
    await waitFor(async () => (await pending(page)) === null, "the order given");
    const deck = await gameFacts<string[]>(page, "(s) => Object.values(s.game.encounterDecks)[0].deck");
    expect(deck.slice(0, 2)).toEqual([two, one]);
    expect(errors).toEqual([]);
  });
}

export function deckPickPhoneTests(layout: Layout): void {
  fewAt(layout, { width: 375, height: 667 });
  fewAt(layout, { width: 860, height: 412 });
  flyoutsAt(layout, { width: 375, height: 667 });
  resizedFrom(layout, { width: 412, height: 924 }, { width: 860, height: 412 });
  shuffledAt(layout, { width: 375, height: 667 });
  coveredAt(layout, { width: 412, height: 924 });
  peekAt(layout, { width: 375, height: 667 });

  test("a swipe across a long facedown row turns nothing over", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "covered-many", { width: 375, height: 667 });
    const { swipe, tap } = await finger(page);
    const y = (await stop(page, "reveal"))!.y - 200;
    await swipe({ x: 320, y }, { x: 60, y }, 16);
    await ready(page);
    expect(await stop(page, "reveal"), "still facedown").not.toBeNull();
    await tap({ x: 60, y });
    await waitFor(async () => (await stop(page, "reveal")) === null, "a tap on a card turns them over");
    expect(await picked(page)).toEqual([]);
  });

  test("a swipe across a long row of found cards scrolls it and picks nothing", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "many", { width: 375, height: 667 });
    const offered = await offeredOf(page);
    expect(offered.length).toBeGreaterThan(6);
    const { swipe, tap } = await finger(page);
    const before = await cardRect(page, offered[1]!);
    await swipe({ x: 320, y: centre(before).y }, { x: 60, y: centre(before).y }, 16);
    await ready(page);
    expect((await cardRect(page, offered[1]!)).x, "the row scrolled").toBeLessThan(before.x);
    expect(await picked(page)).toEqual([]);
    const lies = await Promise.all(offered.map(async (id) => [id, await cardRect(page, id)] as const));
    const [id, whole] = lies.find(([, { x, width }]) => x >= 0 && x + width <= 375)!;
    await tap({ x: whole.x + 14, y: whole.y + whole.height / 3 });
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    expect(await picked(page)).toEqual([id]);
    expect(errors).toEqual([]);
  });
}
