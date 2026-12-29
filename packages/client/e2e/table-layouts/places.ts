/** What the browser tests of places, shows and ships lying beside the schemes share: each takes the layout's id. */
import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { startOnBoard } from "../qa-wave10-recheck-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { focusedKey, keepLayoutIn } from "./layout-helpers.js";
import { centre, hoverShown } from "./shared.js";

export interface PlaceGame {
  readonly environments: readonly string[];
  readonly scheme: string;
}

/** A dealt game of `scenarioId` on `layout`, past the mulligan, once its environments are on the table. */
export async function openPlaces(page: Page, layout: string, scenarioId: string): Promise<PlaceGame> {
  await keepLayoutIn(page, layout);
  await openApp(page);
  await startOnBoard(page, {
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 2026,
  });
  const [environments, scheme] = await gameFacts<[string[], string]>(
    page,
    "(s) => [s.game.villainArea, s.game.mainScheme.instanceId]",
  );
  return { environments, scheme };
}

export const rectOfCard = (page: Page, id: string): Promise<Rect> =>
  waitFor(() => focusRect(page, `card:${id}`), `the card ${id} on the table`);

/** The place is a strip: wider than tall, by the schemes, clear of the main scheme. */
export async function expectStrip(page: Page, id: string, scheme: string): Promise<void> {
  const place = await rectOfCard(page, id);
  const main = await rectOfCard(page, scheme);
  expect(place.width, "wider than it is tall").toBeGreaterThan(place.height);
  const apart =
    place.x >= main.x + main.width - 1 || place.y >= main.y + main.height - 1 || main.x >= place.x + place.width - 1;
  expect(apart, "clear of the main scheme").toBe(true);
}

export const inspectUp = (page: Page) =>
  waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null), "the card read large");

async function inspectGone(page: Page): Promise<void> {
  await waitFor(async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true), "it is put away");
  await settle(page);
}

/** The D-pad presses that take the ring from where it is to `key`, by the table's own way of walking. */
const pathTo = (page: Page, key: string) =>
  page.evaluate(async (target) => {
    const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
      spatialStep: (keys: string[], rectOf: (key: string) => unknown, from: string, direction: string) => string | null;
    };
    const debug = (
      window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][]; focusedKey(): string } }
    ).__mcBoardDebug;
    const rects = new Map(debug.allFocusRects());
    const queue: [string, string[]][] = [[debug.focusedKey(), []]];
    const seen = new Set<string>();
    while (queue.length > 0) {
      const [from, path] = queue.shift()!;
      if (from === target) return path;
      for (const direction of ["up", "down", "left", "right"]) {
        const next = spatialStep([...rects.keys()], (each) => rects.get(each), from, direction);
        if (next === null || seen.has(next)) continue;
        seen.add(next);
        queue.push([next, [...path, direction]]);
      }
    }
    return null;
  }, key);

/** Walks the ring to the card `id` with the D-pad. */
export async function padTo(page: Page, id: string): Promise<void> {
  const key = `card:${id}`;
  // The first press only says where the ring starts.
  await padTap(page, PAD.up);
  const path = await pathTo(page, key);
  expect(path, "a run of D-pad presses reaches it").not.toBeNull();
  for (const direction of path!) await padTap(page, PAD[direction as "up" | "down" | "left" | "right"]);
  expect(await focusedKey(page)).toBe(key);
}

/** A mouse rests on the place (its whole card comes up), a click reads it, and a pad does the same. */
export async function deskPlace(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await installPad(page);
  const { environments, scheme } = await openPlaces(page, layout, "absorbing-man");
  const [place] = environments;
  await expectStrip(page, place!, scheme);

  const at = centre(await rectOfCard(page, place!));
  await page.mouse.move(at.x, at.y);
  await expect.poll(() => hoverShown(page)).toBe(place);
  await page.mouse.click(at.x, at.y);
  await inspectUp(page);
  await page.keyboard.press("Escape");
  await inspectGone(page);
  await page.mouse.move(2, 2);

  await padWake(page);
  await padTo(page, place!);
  await padTap(page, PAD.a);
  await inspectUp(page);
  await padTap(page, PAD.b);
  await inspectGone(page);
  expect(errors).toEqual([]);
}

/** A finger reads the place. */
export async function phonePlace(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  const { environments, scheme } = await openPlaces(page, layout, "absorbing-man");
  const [place] = environments;
  await expectStrip(page, place!, scheme);
  const at = centre(await rectOfCard(page, place!));
  await page.touchscreen.tap(at.x, at.y);
  await inspectUp(page);
  expect(errors).toEqual([]);
}
