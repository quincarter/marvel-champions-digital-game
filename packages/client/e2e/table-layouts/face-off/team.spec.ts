import { expect, test, type Page } from "@playwright/test";
import { findText, pressAt, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { keepLayout, rectOf } from "./helpers.js";

/** Three heroes at the table (#659): a teammate's View puts that hero on your side, whole, and back again. */

const onHeroSide = async (page: Page, name: string): Promise<boolean> => {
  const side = await rectOf(page, "me");
  return (await findText(page, name, "Board")).some(
    ({ x, y }) => x >= side.x && x <= side.x + side.width && y >= side.y && y <= side.y + side.height,
  );
};

/** Presses the first tag's View, which on a small tag is the tag itself. */
async function pressView(page: Page): Promise<void> {
  const [, tag] = await waitFor(
    () =>
      page.evaluate(() => {
        type Views = { __mcBoardDebug: { seatViewRects(): [string, Rect][] } };
        type Rect = { x: number; y: number; width: number; height: number };
        return (window as unknown as Views).__mcBoardDebug.seatViewRects()[0] ?? null;
      }),
    "a teammate's View",
  );
  await pressAt(page, tag.x + Math.min(20, tag.width / 2), tag.y + tag.height / 2);
}

for (const [name, size] of [
  ["a wide screen", { width: 1440, height: 900 }],
  ["an upright tablet", { width: 820, height: 1180 }],
] as const)
  test(`shows another hero's side from their tag on ${name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=crowded", { landing: "Board" });
    await settle(page);
    const shown = (hero: string) =>
      waitFor(async () => ((await onHeroSide(page, hero)) ? true : null), `${hero} on the hero's side`, 15_000);

    await shown("Stephen Strange");
    expect(await onHeroSide(page, "Peter Parker")).toBe(false);
    await pressView(page);
    await shown("Peter Parker");
    expect(await onHeroSide(page, "Stephen Strange")).toBe(false);
    await settle(page);

    // Your own tag stands among the others now, and brings you back.
    await pressView(page);
    await shown("Stephen Strange");
    expect(errors).toEqual([]);
  });
