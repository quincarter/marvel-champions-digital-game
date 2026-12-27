import { expect, type Page } from "@playwright/test";
import { focusRect, isSceneUp, settle, waitFor, zoneRect } from "../../helpers.js";
import { answerChoice, declineMulligans, gameFacts, openApp, startGame, type Rect } from "../../wave6-helpers-b.js";

export const LAYOUT = "playmat";

export const HERO_DECK = "core-spider-man-justice";

/** Every visit opens with this layout already chosen in Settings, whatever else the app has saved there. */
export const keepLayout = (page: Page) =>
  page.addInitScript((tableLayout) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, tableLayout }));
  }, LAYOUT);

export async function rectOf(page: Page, zone: string): Promise<Rect> {
  const rect = await zoneRect(page, zone);
  if (!rect) throw new Error(`the table has no ${zone}`);
  return rect;
}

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

/** The key of the stop with the focus ring, "" with none. */
export const focusedKey = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey() ?? "",
  );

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

type Direction = "up" | "down" | "left" | "right";

/**
 * Walks the focus ring to `target` with real direction presses: before each one, the shortest way there over the stops
 * drawn now is worked out with the game's own spatial rule, and its first press is made.
 */
export async function walkTo(
  page: Page,
  target: string,
  press: (direction: Direction) => Promise<void>,
): Promise<void> {
  const trail: string[] = [];
  /** Presses that left the ring where it was: the scene keeps it there, so another way round is taken. */
  const dead: string[] = [];
  for (let i = 0; i < 30; i++) {
    const from = await focusedKey(page);
    if (from === target) return;
    const direction = await page.evaluate(
      async ([goal, blocked]) => {
        const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
          spatialStep: (
            keys: string[],
            rectOf: (k: string) => unknown,
            from: string | null,
            way: string,
          ) => string | null;
        };
        const debug = (
          window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][]; focusedKey(): string | null } }
        ).__mcBoardDebug;
        const rects = new Map(debug.allFocusRects());
        const start = debug.focusedKey();
        // The first press only shows the ring.
        if (start === null) return "right";
        const seen = new Set([start]);
        const queue: [string, string | null][] = [[start, null]];
        for (const [key, first] of queue)
          for (const way of ["up", "down", "left", "right"]) {
            if (blocked.includes(`${key} ${way}`)) continue;
            const next = spatialStep([...rects.keys()], (stop) => rects.get(stop), key, way);
            if (!next || seen.has(next)) continue;
            if (next === goal) return first ?? way;
            seen.add(next);
            queue.push([next, first ?? way]);
          }
        return null;
      },
      [target, dead] as const,
    );
    trail.push(`${from} ${direction}`);
    expect(direction, `a way to ${target}: ${trail.join(", ")}`).not.toBeNull();
    await press(direction as Direction);
    if ((await focusedKey(page)) === from) dead.push(`${from} ${direction}`);
  }
  throw new Error(`never reached ${target}: ${trail.join(", ")}`);
}
