import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, quietGuide } from "./wave6-helpers-b.js";
import type { RoomServer } from "./live-room-helpers.js";

/** A hosted game and a page that watches it from its link: what the specs of a watched live game share (#876). */

export type Box = { x: number; y: number; width: number; height: number };

export interface HostGame {
  readonly context: BrowserContext;
  readonly page: Page;
}

/** Plays a watchable dev game's mulligans in its own context (own saves), so the room exists and holds commands. */
export async function startHost(
  browser: Browser,
  baseURL: string,
  room: RoomServer,
  scenario = "rhino",
): Promise<HostGame> {
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.goto(`/?screen=board&scenario=${scenario}&deck=drs-protection&seed=3&watch=1`);
  await waitForScene(page, "Board", 30000);
  await declineMulligans(page);
  await waitFor(
    async () => ((room.room()?.logLength() ?? 0) > 0 ? true : null),
    "the room holds the first commands",
    30000,
  );
  return { context, page };
}

export const hasWord = async (page: Page, word: RegExp): Promise<boolean> =>
  (await visibleTexts(page)).some((t) => word.test(t.text.trim()));

export async function openWatch(page: Page, hash: string): Promise<void> {
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.goto(`/?unlock=all#watch=${hash}`);
}

/** The game's versus screen may hold the board back; a press ends it. Returns when the board is up. */
export async function reachBoard(page: Page): Promise<void> {
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      if (scenes.includes("Board") && scenes.includes("ReplayTransportOverlay")) return true;
      if (scenes.includes("ReplayVersus")) await page.keyboard.press("Space");
      return null;
    },
    "the watched board",
    45000,
  );
  await settle(page);
}

/** Where a control of the replay's bar is, its step's box (`label`) or the strip over it (`strip`). */
export const transportRect = (page: Page, id: string): Promise<Box | null> =>
  page.evaluate(
    (control) =>
      (window as unknown as { __mcReplayDebug?: { rect: (id: string) => Box | null } }).__mcReplayDebug?.rect(
        control,
      ) ?? null,
    id,
  );

/** `word` is on screen once, whole inside `box`. */
export async function wordInside(page: Page, word: RegExp, box: Box | null): Promise<void> {
  expect(box, "its place is drawn").not.toBeNull();
  const found = (await visibleTexts(page)).filter((t) => word.test(t.text.trim()));
  expect(found, `${word} is drawn once`).toHaveLength(1);
  const [text] = found;
  expect(text!.x - text!.w / 2, "starts inside").toBeGreaterThanOrEqual(box!.x);
  expect(text!.x + text!.w / 2, "ends inside").toBeLessThanOrEqual(box!.x + box!.width);
  expect(text!.y, "under its top").toBeGreaterThan(box!.y);
  expect(text!.y, "over its foot").toBeLessThan(box!.y + box!.height);
}
