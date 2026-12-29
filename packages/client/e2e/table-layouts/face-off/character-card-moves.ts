import type { Page } from "@playwright/test";
import { waitFor } from "../../helpers.js";

/** The hero's and the villain's own cards on the move when the player puts them elsewhere (#659). */

export interface CardNow {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}

type Hooks = { __mcBoardDebug: { characterCardsNow(): CardNow[] }; __mcCardFrames?: CardNow[][] };

export const cardsNow = (page: Page) =>
  page.evaluate(() => (window as unknown as Hooks).__mcBoardDebug.characterCardsNow());

/** Notes where both cards are on every frame from now on. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const hooks = window as unknown as Hooks;
    const frames: CardNow[][] = [];
    hooks.__mcCardFrames = frames;
    const note = () => {
      if (hooks.__mcCardFrames !== frames) return;
      frames.push(hooks.__mcBoardDebug.characterCardsNow());
      requestAnimationFrame(note);
    };
    note();
  });

/** The frames from a pick in the open Table view until the cards are still again, the first of them from before it. */
export async function framesOf(page: Page, stop: string): Promise<readonly CardNow[][]> {
  await watch(page);
  await page.locator(`[data-stop$="${stop}"]`).click();
  const frames = () => page.evaluate(() => (window as unknown as Hooks).__mcCardFrames!);
  await waitFor(async () => {
    const seen = (await frames()).map((frame) => JSON.stringify(frame));
    const last = seen.at(-1);
    return last !== seen[0] && seen.slice(-20).every((frame) => frame === last) ? true : null;
  }, "the cards to move and come to rest");
  const all = await frames();
  await page.evaluate(() => {
    delete (window as unknown as Hooks).__mcCardFrames;
  });
  return all;
}

/** How many different places or shades one of the cards had strictly between its first and its last. */
export function between(frames: readonly CardNow[][], card: number, what: keyof CardNow): number {
  const values = frames.flatMap((frame) => (frame[card] ? [frame[card][what]] : []));
  const [first, last] = [values[0], values.at(-1)];
  return new Set(values.filter((value) => value !== first && value !== last)).size;
}
