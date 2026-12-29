import { expect, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor, zoneRect } from "../helpers.js";
import { openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/** Sets the density over a game that goes on (`settings-search.spec.ts` presses the row in Settings). */
export const pickDensity = (page: Page, tableDensity: "desktop" | "tablet") =>
  page.evaluate(async (value) => {
    const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { settings: object } };
    appSession().settings = { ...appSession().settings, tableDensity: value };
  }, tableDensity);

/**
 * An 11 inch tablet's page in a browser (#659) has a desktop's whole cards, and the pictures of a tablet once Table
 * density in Settings says so, without leaving the game. The hand moves with it, so its height tells the two apart.
 */
export async function densityChangesTheTable(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1130, height: 585 });
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=villain-stack", { landing: "Board" });
  await settle(page);
  const hand = async () => (await zoneRect(page, "hand"))!.height;
  const desktop = await hand();
  await pickDensity(page, "tablet");
  await waitFor(async () => ((await hand()) < desktop ? true : null), "the tablet's look");
  await pickDensity(page, "desktop");
  await waitFor(async () => ((await hand()) === desktop ? true : null), "the desktop's look again");
  expect(errors).toEqual([]);
}
