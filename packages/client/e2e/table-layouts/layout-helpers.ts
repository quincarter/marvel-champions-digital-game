import type { Page } from "@playwright/test";
import { waitFor, zoneRect } from "../helpers.js";
import type { Rect } from "../wave6-helpers-b.js";

/** What the browser tests of every table layout need: each takes the layout's id, and none knows one. */

/** The page opens with `layout` already chosen in Settings. */
export const keepLayoutIn = (page: Page, layout: string) =>
  page.addInitScript((tableLayout) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, tableLayout }));
  }, layout);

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
