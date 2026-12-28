/**
 * A question that picks players on a table of loose cards: the hero cards fly out over the table, a tap picks and
 * numbers them, and the held hand's panel sends the answer. No sheet covers the table. Each layout's own specs call
 * these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { hasText, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import type { Layout } from "./held-pick.js";
import { centre, expectOnScreen, finger } from "./shared.js";

type Size = { readonly width: number; readonly height: number };

/** A question answers no press for its first moment (`INLINE_ARM_MS`), and the cards take theirs to come out. */
const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(700);
};
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const decider = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.playerId ?? null");
const hands = (page: Page) => gameFacts<number[]>(page, "(s) => s.game.players.map((each) => each.hand.length)");

const stop = (page: Page, key: string) =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);
const cardOf = async (page: Page, player: string) =>
  waitFor(() => stop(page, `option:${player}`), `the hero card of ${player}`);
const picked = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcChoiceDebug: { selected(): string[] } }).__mcChoiceDebug.selected());
const focused = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
  );

const press = async (page: Page, key: string) => {
  const at = centre(await waitFor(() => stop(page, key), `the control ${key}`));
  await page.mouse.click(at.x, at.y);
  await settle(page);
};

const shot = async (page: Page, layout: string, name: string) => {
  const { width, height } = page.viewportSize()!;
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout}-players-${name}-${width}x${height}.png` });
};

/** `order`: Assault on NORAD in the villain phase. `one`: Commander on the hero's own turn. */
async function open(page: Page, pick: "order" | "one", seats: number): Promise<void> {
  await openApp(page, `screen=board&unlock=all&fixture=player-pick&pick=${pick}&seats=${seats}`, { landing: "Board" });
  const kind = pick === "order" ? "orderPlayers" : "choosePlayer";
  await waitFor(async () => (await pending(page)) === kind, "the question", 60_000);
  await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
  await ready(page);
}

const seatIds = (seats: number): string[] => Array.from({ length: seats }, (_, i) => `p${i + 1}`);

/** Every hero card and its View stand on the screen at once, clear of each other and large enough to press. */
async function laidOut(page: Page, seats: number): Promise<void> {
  const cards: Rect[] = [];
  for (const player of seatIds(seats)) {
    const card = await cardOf(page, player);
    expectOnScreen(page, card, `the hero card of ${player}`);
    const view = (await stop(page, `option:view-table:${player}`))!;
    expectOnScreen(page, view, `View table under ${player}`);
    expect(card.width).toBeGreaterThanOrEqual(56);
    cards.push(card);
  }
  cards.forEach((a, i) =>
    cards.slice(i + 1).forEach((b) => {
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, "no card lies on another").toBe(true);
    }),
  );
}

/** Assault on NORAD: numbered as tapped, renumbered on a second tap, sent in that order. */
function orderAt(layout: Layout, seats: number, size: Size) {
  test(`${seats} players are ordered on their hero cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "order", seats);
    await laidOut(page, seats);
    expect(await hasText(page, `Pick ${seats} players in order`), "what is missing").toBe(true);
    expect(await hasText(page, "resolves Assault on NORAD"), "why it asks").toBe(true);
    expect(await stop(page, "confirm"), "the button waits for the whole order").toBeNull();
    await shot(page, layout.name, `order${seats}`);

    const order = seatIds(seats).reverse();
    await press(page, `option:${order[0]}`);
    await press(page, `option:${order[1]}`);
    // A second tap takes it out, and the later numbers move up.
    await press(page, `option:${order[0]}`);
    expect(await picked(page)).toEqual([order[1]]);
    await press(page, `option:${order[1]}`);
    for (const player of order) await press(page, `option:${player}`);
    expect(await picked(page)).toEqual(order);
    expect(await hasText(page, seats > 2 ? "first" : ", then "), "the button says what it does").toBe(true);
    await shot(page, layout.name, `order${seats}-picked`);
    await press(page, "confirm");
    // The first in the order is asked first.
    await waitFor(async () => (await pending(page)) === "chooseOption", "the first player's own choice");
    expect(await decider(page)).toBe(order[0]);
    expect(errors).toEqual([]);
  });
}

/** Commander: one player, chosen and sent. */
function oneAt(layout: Layout, seats: number, size: Size) {
  test(`one of ${seats} players is chosen on the hero cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "one", seats);
    await laidOut(page, seats);
    const before = await hands(page);
    await press(page, "option:p1");
    await press(page, "option:p2");
    expect(await picked(page), "one pick only: the next takes its place").toEqual(["p2"]);
    expect(await hasText(page, "Choose Spider-Man")).toBe(true);
    await shot(page, layout.name, `one${seats}-picked`);
    await press(page, "confirm");
    await waitFor(async () => (await pending(page)) === null, "the player chosen");
    expect((await hands(page))[1]).toBe(before[1]! + 1);
    expect(errors).toEqual([]);
  });
}

/** What the sheet's View table did: the other seat's table is looked at and the picks are kept. */
function viewAt(layout: Layout, size: Size) {
  test(`a player's table is looked at before choosing at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "order", 2);
    await press(page, "option:p2");
    await press(page, "option:view-table:p2");
    await waitFor(() => stop(page, "peek-back"), "the table, with the way back");
    expect(await pending(page), "looking answers nothing").toBe("orderPlayers");
    expect(await gameFacts<string>(page, "(s) => s.peekSeat")).toBe("p2");
    await shot(page, layout.name, "view");
    await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p1");
    expect(await picked(page)).toEqual(["p2"]);
    expect(errors).toEqual([]);
  });
}

export function playerPickTests(layout: Layout): void {
  orderAt(layout, 2, { width: 1440, height: 900 });
  orderAt(layout, 4, { width: 1024, height: 768 });
  orderAt(layout, 4, { width: 768, height: 1024 });
  oneAt(layout, 2, { width: 1440, height: 900 });
  viewAt(layout, { width: 1440, height: 900 });

  test("the players are ordered and sent with the keys", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await layout.keep(page);
    await open(page, "order", 2);
    const tabTo = async (key: string) => {
      for (let i = 0; i < 12 && (await focused(page)) !== key; i++) await page.keyboard.press("Tab");
      expect(await focused(page)).toBe(key);
    };
    await tabTo("option:view-table:p2");
    for (const player of ["p2", "p1"]) {
      await tabTo(`option:${player}`);
      await page.keyboard.press("Enter");
      await settle(page);
    }
    expect(await picked(page)).toEqual(["p2", "p1"]);
    await tabTo("confirm");
    await page.keyboard.press("Enter");
    await waitFor(async () => (await pending(page)) === "chooseOption", "the order sent");
    expect(await decider(page)).toBe("p2");
    expect(errors).toEqual([]);
  });

  test("a player is chosen and sent with a controller", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await layout.keep(page);
    await open(page, "one", 2);
    await padWake(page);
    await padTap(page, PAD.right);
    await settle(page);
    const first = await focused(page);
    expect(first, "the ring lands on a hero card").toMatch(/^option:p[12]$/);
    await padTap(page, PAD.a);
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    await padTap(page, PAD.start);
    await waitFor(async () => (await pending(page)) === null, "the player chosen");
    expect(errors).toEqual([]);
  });

  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("a press during the flight picks, and every card is back on the table afterwards", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=one&seats=4", { landing: "Board" });
      const card = centre(await waitFor(() => stop(page, "option:p4"), "the hero card", 60_000));
      /** How many of the question's cards are still short of their places. */
      const flying = () =>
        page.evaluate(
          () =>
            (
              window.__mcGame!.scene.getScene("ChoiceOverlay").children.list as unknown as {
                type: string;
                visible: boolean;
                scale: number;
              }[]
            ).filter((each) => each.type === "Container" && each.visible && each.scale < 0.999).length,
        );
      // Past the moment a new question takes no press (`INLINE_ARM_MS`), with the last card still on its way.
      await page.waitForTimeout(520);
      await page.mouse.click(card.x, card.y);
      await waitFor(async () => (await picked(page)).length === 1, "the press picked the card");
      expect(await flying(), "the press landed the cards").toBe(0);
      await ready(page);
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await waitFor(
        () =>
          page.evaluate(
            () => !window.__mcGame!.scene.getScenes(true).some((s) => s.sys.settings.key.startsWith("Players")),
          ),
        "the cards home",
      );
      const hero = await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId");
      const hidden = await page.evaluate((id) => {
        const board = window.__mcGame!.scene.getScene("Board") as unknown as {
          drawnCard(card: string): { parts: { visible: boolean }[] };
        };
        return board.drawnCard(id).parts.filter((part) => !part.visible).length;
      }, hero);
      expect(hidden, "the table draws the hero card again").toBe(0);
      expect(errors).toEqual([]);
    });
  });
}

export function playerPickPhoneTests(layout: Layout): void {
  orderAt(layout, 4, { width: 375, height: 667 });
  orderAt(layout, 4, { width: 412, height: 720 });
  orderAt(layout, 4, { width: 667, height: 375 });
  orderAt(layout, 2, { width: 412, height: 924 });
  oneAt(layout, 4, { width: 375, height: 667 });
  viewAt(layout, { width: 375, height: 667 });

  test("a swipe across the hero cards picks nothing and a tap picks", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await layout.keep(page);
    await open(page, "one", 4);
    const { swipe, tap } = await finger(page);
    // Lifted over another card, and over View table.
    await swipe(centre(await cardOf(page, "p1")), centre(await cardOf(page, "p4")), 16);
    await swipe(centre(await cardOf(page, "p3")), centre((await stop(page, "option:view-table:p3"))!), 16);
    await ready(page);
    expect(await picked(page)).toEqual([]);
    expect(await stop(page, "peek-back"), "no table was looked at").toBeNull();
    await tap(centre(await cardOf(page, "p3")));
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    expect(errors).toEqual([]);
  });

  test.describe("in Spanish", () => {
    test.use({ locale: "es-ES" });

    test("the question is asked in Spanish", async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: 412, height: 924 });
      await layout.keep(page);
      await open(page, "order", 2);
      expect(await hasText(page, "Elige 2 jugadores en orden")).toBe(true);
      await press(page, "option:p2");
      await press(page, "option:p1");
      expect(await hasText(page, "luego")).toBe(true);
      await shot(page, layout.name, "es");
    });
  });
}
