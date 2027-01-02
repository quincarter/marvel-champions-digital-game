import { expect, type Page } from "@playwright/test";
import { waitFor, zoneRect } from "../helpers.js";
import { PAD, padTap } from "../pad-e2e-helpers.js";
import type { Rect } from "../wave6-helpers-b.js";

/** What the browser tests of every table layout need: each takes the layout's id, and none knows one. */

/** The page opens with `layout` already chosen in Settings. */
export const keepLayoutIn = (page: Page, layout: string) =>
  page.addInitScript((tableLayout) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, tableLayout }));
  }, layout);

/** The page opens with one of the two drags already on or off in Settings. */
export const keepDrag = (page: Page, drag: "dragFromHand" | "dragToTarget", on: boolean) =>
  page.addInitScript(
    ([field, value]) => {
      const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...settings, [field]: value }));
    },
    [drag, on] as const,
  );

/** Picks a layout the way a save from another device does: the table hears of it without any control being pressed. */
export const pickBehind = (page: Page, layout: string) =>
  page.evaluate(async (tableLayout) => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { settings: object };
    };
    appSession().settings = { ...appSession().settings, tableLayout };
  }, layout);

/** The old table's picture, up over the game for as long as a change of layout can be seen. */
export const changing = (page: Page) => page.locator("[data-table-picture]");

export async function rectOf(page: Page, zone: string): Promise<Rect> {
  const rect = await zoneRect(page, zone);
  if (!rect) throw new Error(`the table has no ${zone}`);
  return rect;
}

/** The key of the stop with the focus ring. */
export const focusedKey = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey() ?? "",
  );

/** The Team-Up picture that a full play area opens with has come up over the table and closed by itself. */
export const teamUpGone = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
          (splash) => splash.closed,
        ),
      ),
    "the Team-Up picture to have come and gone",
  );

/** The stops no run of D-pad presses reaches from where the focus is. */
export const unreached = (page: Page) =>
  page.evaluate(async () => {
    const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
      spatialStep: (keys: string[], rectOf: (key: string) => unknown, from: string, direction: string) => string | null;
    };
    const debug = (
      window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][]; focusedKey(): string } }
    ).__mcBoardDebug;
    const rects = new Map(debug.allFocusRects());
    const reached = new Set([debug.focusedKey()]);
    for (const key of reached)
      for (const direction of ["left", "right", "up", "down"]) {
        const next = spatialStep([...rects.keys()], (stop) => rects.get(stop), key, direction);
        if (next) reached.add(next);
      }
    return [...rects.keys()].filter((key) => !reached.has(key));
  });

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
          window as unknown as {
            __mcBoardDebug: {
              allFocusRects(): [string, unknown][];
              focusedKey(): string | null;
              selectionKind(): string;
            };
          }
        ).__mcBoardDebug;
        // A sheet of cards keeps the keys: the table under it is drawn, and no press goes there.
        const sheet = debug.selectionKind() === "choosingSearched";
        const rects = new Map(debug.allFocusRects().filter(([key]) => !sheet || /^(bar:|cancel$)/.test(key)));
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

/** `walkTo` with the D-pad. */
export const padTo = (page: Page, target: string): Promise<void> =>
  walkTo(page, target, (way) => padTap(page, PAD[way]));

/**
 * Every picture the table asked for is in and drawn. The draw an arrival brings can ask for more (a full-size copy for
 * the card being held), a frame or two later: so it has to stay that way a moment, not only be so once.
 */
export const artStill = (page: Page) =>
  waitFor(
    () =>
      page.evaluate(async () => {
        const settled = () =>
          (window as unknown as { __mcBoardDebug: { artSettled(): boolean } }).__mcBoardDebug.artSettled();
        const since = performance.now();
        while (settled()) {
          if (performance.now() - since > 400) return true;
          await new Promise((next) => requestAnimationFrame(next));
        }
        return null;
      }),
    "the card pictures to be in",
    30_000,
  );

/**
 * Counts each time the table's first object is a new one, which is a table drawn from scratch. Starts once the card
 * pictures are in: each batch of them draws the table, whatever the test is doing.
 */
export async function countBuilds(page: Page): Promise<void> {
  await artStill(page);
  await page.evaluate(() => {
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
}
