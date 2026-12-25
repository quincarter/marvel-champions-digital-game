import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1687: a decision sheet docked beside the cards is a scene above them, so the hover popover of a card next to it
 * was drawn under the sheet and lost part of its text. The popover opens beside the sheet instead.
 */
test.skip(({ isMobile }) => isMobile, "the hover popover is for a mouse on a desktop");
test.use({ viewport: { width: 1600, height: 900 } });

const clearOf = (a: Rect, b: Rect): boolean =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

const onScreen = (rect: Rect): boolean =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 1600 && rect.y + rect.height <= 900;

const debug = <T>(page: Page, name: "dock" | "hoverRect" | "hoverRects"): Promise<T | null> =>
  page.evaluate(
    (read) =>
      ((window as unknown as { __mcSetupDealDebug?: Record<string, () => unknown> }).__mcSetupDealDebug?.[read]?.() ??
        null) as never,
    name,
  );

const restOn = async (page: Page, rect: Rect): Promise<void> => {
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.move(x + 4, y + 4, { steps: 4 });
};

test("setting up Zola: Hydra Prison's popover opens clear of the ally search docked under it", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=setup-deal&scenario=zola&deck=spider-woman-aggression-justice&seed=11", {
    landing: "SetupDeal",
  });
  const dock = await waitFor(() => debug<Rect>(page, "dock"), "the docked ally search", 60_000);
  await settle(page);

  const cards = (await debug<[string, Rect][]>(page, "hoverRects"))!;
  expect(cards, "only the revealed setup card is beside the sheet").toHaveLength(1);
  await restOn(page, cards[0]![1]);
  const popover = await waitFor(() => debug<Rect>(page, "hoverRect"), "Hydra Prison's popover");
  if (SHOT) await page.screenshot({ path: `${SHOT}/setup-hover.png` });
  expect(clearOf(popover, dock), `popover ${JSON.stringify(popover)} under sheet ${JSON.stringify(dock)}`).toBe(true);
  expect(onScreen(popover)).toBe(true);
  expect(popover.width, "still a larger copy to read").toBeGreaterThan(400);
  expect(errors).toEqual([]);
});
