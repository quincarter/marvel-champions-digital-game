import { expect, type Page } from "@playwright/test";
import { focusRect, isSceneUp, settle, waitFor, zoneRect } from "../../helpers.js";
import { answerChoice, declineMulligans, gameFacts, openApp, startGame, type Rect } from "../../wave6-helpers-b.js";
import { keepLayoutIn } from "../layout-helpers.js";

export { focusedKey, rectOf, walkTo } from "../layout-helpers.js";

export const LAYOUT = "playmat";

export const HERO_DECK = "core-spider-man-justice";

/** The tables a pad plays on: the project's own size, and couch mode's short ones (a 1080p TV at 200%, and at 300%). */
export const PAD_SIZES = [null, { width: 960, height: 540 }, { width: 889, height: 500 }] as const;
export const sizeName = (size: { readonly width: number; readonly height: number } | null) =>
  size ? ` at ${size.width}x${size.height}` : "";

/** Every visit opens with this layout already chosen in Settings, whatever else the app has saved there. */
export const keepLayout = (page: Page) => keepLayoutIn(page, LAYOUT);

/** Waits until the table drawn is this layout's: only it gives the villain a spot of his own. */
export const laidOut = (page: Page) => waitFor(() => zoneRect(page, "villain"), "the table of this layout", 30_000);

/** A game started on the Board at the first turn, on this layout. */
export async function newGame(page: Page, scenarioId = "rhino", seed = 7): Promise<void> {
  await startGame(page, { scenarioId, decks: [HERO_DECK], seed });
  while (await isSceneUp(page, "ChoiceOverlay")) {
    const facts = await gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
    if (facts === "mulligan" || facts === null) break;
    await answerChoice(page);
  }
  await declineMulligans(page);
  await laidOut(page);
  await settle(page);
}

export async function openGame(page: Page, query = "unlock=all", seed = 7): Promise<void> {
  await keepLayout(page);
  await openApp(page, query);
  await newGame(page, "rhino", seed);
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

export const landed = (page: Page) =>
  waitFor(async () => ((await flight(page)).running ? null : true), "the cards have landed", 15_000);

export const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

export function expectOnScreen(page: Page, rect: Rect, what: string): void {
  const { width, height } = page.viewportSize()!;
  expect(rect.width, `${what} has a width`).toBeGreaterThan(0);
  expect(rect.x, `${what} from the left`).toBeGreaterThanOrEqual(-1);
  expect(rect.y, `${what} from the top`).toBeGreaterThanOrEqual(-1);
  expect(rect.x + rect.width, `${what} to the right`).toBeLessThanOrEqual(width + 1);
  expect(rect.y + rect.height, `${what} to the foot`).toBeLessThanOrEqual(height + 1);
}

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

export async function cardRect(page: Page, id: string): Promise<Rect> {
  return waitFor(() => focusRect(page, `card:${id}`), `the card ${id} on the table`);
}
