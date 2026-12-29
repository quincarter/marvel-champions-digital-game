/** A hero's attack crossing the two mats of a phone, with a tip due: the card is seen all the way, then the tip. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut, landed } from "./helpers.js";

test.use({ reducedMotion: "no-preference" });

test("a tip waits until a card on its way across the table is home", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await keepLayout(page);
  // `openApp` turns the tips off unless it is told not to.
  await openApp(page, "screen=board&fixture=drones", { landing: "Board", quiet: false });
  await laidOut(page);
  await landed(page);
  await settle(page);
  // Every frame from here on: whether a card is in flight, and whether a tip is drawn.
  await page.evaluate(() => {
    const seen = { together: 0, flights: 0, after: 0 };
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    const board = window.__mcGame!.scene.getScene("Board");
    const drawn = (list: { type: string; text?: string; list?: never[] }[]): boolean =>
      list.some((each) => (each.type === "Text" && each.text === "TIP") || (each.list ? drawn(each.list) : false));
    board.events.on("postupdate", () => {
      const debug = (window as unknown as { __mcBoardDebug: { looseMotion(): { running: boolean } } }).__mcBoardDebug;
      const flying = debug.looseMotion().running;
      const tip = drawn(board.children.list as never[]);
      if (flying) seen.flights++;
      if (flying && tip) seen.together++;
      if (!flying && tip && seen.flights > 0) seen.after++;
    });
  });
  const tap = async (rect: Rect) => {
    const at = centre(rect);
    await page.touchscreen.tap(at.x, at.y);
  };
  await tap((await focusRect(page, "basic:attack"))!);
  // The villain's own row in the list of targets.
  const villain = await waitFor(() => focusRect(page, "card:i1"), "the targets");
  await settle(page);
  await tap(villain);
  const seen = () =>
    page.evaluate(() => (window as unknown as { __seen: Record<"together" | "flights" | "after", number> }).__seen);
  await expect.poll(async () => (await seen()).after, { timeout: 15_000 }).toBeGreaterThan(0);
  expect((await seen()).flights, "the hero crossed the table").toBeGreaterThan(5);
  expect((await seen()).together, "no tip over the flight").toBe(0);
  expect(errors).toEqual([]);
});
