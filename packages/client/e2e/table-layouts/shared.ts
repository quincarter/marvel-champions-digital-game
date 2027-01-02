/** What the browser tests of every table layout share: the cast, what a press would change, and a real finger. */
import { expect, type Page } from "@playwright/test";
import { focusRect, waitFor } from "../helpers.js";
import { gameFacts, type Rect } from "../wave6-helpers-b.js";

export type At = { readonly x: number; readonly y: number };

export const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

export function expectOnScreen(page: Page, rect: Rect, what: string): void {
  const { width, height } = page.viewportSize()!;
  expect(rect.width, `${what} has a width`).toBeGreaterThan(0);
  expect(rect.x, `${what} from the left`).toBeGreaterThanOrEqual(-1);
  expect(rect.y, `${what} from the top`).toBeGreaterThanOrEqual(-1);
  expect(rect.x + rect.width, `${what} to the right`).toBeLessThanOrEqual(width + 1);
  expect(rect.y + rect.height, `${what} to the foot`).toBeLessThanOrEqual(height + 1);
}

export async function cardRect(page: Page, id: string): Promise<Rect> {
  return waitFor(() => focusRect(page, `card:${id}`), `the card ${id} on the table`);
}

/** The card shown large, by instance id. */
export const hoverShown = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { hoverShown(): string | null } }).__mcBoardDebug.hoverShown(),
  );

/** The game's villain, hero and main scheme, by instance id. */
export const cast = async (page: Page) => {
  const [villain, hero, scheme] = await gameFacts<string[]>(
    page,
    "(s) => [s.game.villains[0].instanceId, s.game.players[0].identity.instanceId, s.game.mainScheme.instanceId]",
  );
  return { villain: villain!, hero: hero!, scheme: scheme! };
};

/** A deck with both of a Team-Up's heroes opens on their picture, over the table. */
export const splashGone = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
          (splash) => splash.closed,
        ),
      ),
    "the Team-Up picture to have come and gone",
  );

export const stops = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug.allFocusRects(),
  );

/** Waits until `group` is the one fanned out, or none is. */
export const fannedOut = (page: Page, group: string | null) =>
  waitFor(
    async () => {
      const close = (await stops(page)).find(([key]) => key.startsWith("strip:close:"))?.[0];
      return (close?.slice("strip:close:".length) ?? null) === group ? true : null;
    },
    `${group ?? "nothing"} fanned out`,
  );

/** The player's cards in play of a type, as they lie. */
export const inPlayOf = (page: Page, type: string) =>
  gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === '${type}')`,
  );

/** Every one of `ids` has been on screen in the group that is out, `along` moving through it for more. */
export async function seesEvery(page: Page, ids: readonly string[], along?: (row: Rect) => Promise<void>) {
  const seen = new Set<string>();
  const { width } = page.viewportSize()!;
  for (let i = 0; i < 24; i++) {
    const cards = (await stops(page)).filter(([key]) => ids.some((id) => key === `card:${id}`));
    for (const [key, r] of cards) if (r.x >= -1 && r.x + Math.min(r.width, 20) <= width + 1) seen.add(key.slice(5));
    if (seen.size === ids.length || !along) break;
    await along(cards.map(([, r]) => r).sort((a, b) => b.width - a.width)[0]!);
    await page.waitForTimeout(250);
  }
  expect([...seen].sort(), "every card of the group").toEqual([...ids].sort());
}

/** What a press would change: the scenes up, the ring, the game and how often the table was built. */
export const facts = async (page: Page) => ({
  scenes: await page.evaluate(() =>
    window
      .__mcGame!.scene.getScenes(true)
      .map((scene) => scene.sys.settings.key)
      .filter((key) => /Overlay|Choice/.test(key)),
  ),
  ring: await page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey() ?? "",
  ),
  game: await gameFacts<string>(
    page,
    "(s) => [s.game.players[0].identity.form, s.game.players[0].hand.length, s.game.log?.length].join()",
  ),
  builds: await page.evaluate(() => (window as unknown as { __builds: number }).__builds),
});

/** Counts each time the table's first object is a new one, which is a table drawn from scratch. */
export const countBuilds = (page: Page) =>
  page.evaluate(() => {
    const board = window.__mcGame!.scene.getScene("Board");
    let first = board.children.list[0];
    const count = window as unknown as { __builds: number };
    count.__builds = 0;
    board.events.on("postupdate", () => {
      if (board.children.list[0] === first) return;
      first = board.children.list[0];
      count.__builds++;
    });
  });

export async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: At) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
  const swipe = async (from: At, to: At, stepMs: number) => {
    await send("touchStart", from);
    for (let i = 1; i <= 8; i++) {
      await send("touchMove", { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await page.waitForTimeout(stepMs);
    }
    await send("touchEnd");
  };
  const tap = async (at: At) => {
    await send("touchStart", at);
    await page.waitForTimeout(40);
    await send("touchEnd");
  };
  return { swipe, tap };
}

export interface Flight {
  readonly running: boolean;
  /** Ms into the motion, null with none. */
  readonly at: number | null;
}

/** Where the cards' motion stands (`scenes/board/loose/motion.ts`). */
export const flight = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { looseMotion(): Flight } }).__mcBoardDebug.looseMotion(),
  ) as Promise<Flight>;

/** With motion on, a press while "Round 1, your turn" or a change of layout plays only ends it. */
export const tableStill = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(() => {
        const board = (window as unknown as { __mcBoardDebug: { openingTurn(): boolean; tableSwapping(): boolean } })
          .__mcBoardDebug;
        return (!board.openingTurn() && !board.tableSwapping()) || null;
      }),
    "the table is open to presses",
  );

export const landed = (page: Page) =>
  waitFor(async () => ((await flight(page)).running ? null : true), "the cards have landed", 15_000);
